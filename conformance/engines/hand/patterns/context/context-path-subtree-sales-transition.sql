-- Employee hierarchy: PATH from the root, its length, the level-2 head's name, the parent key,
-- 2024 sales of the employee and of the employee's subtree.
WITH RECURSIVE p AS (
  SELECT EmployeeKey, ParentEmployeeKey, CAST(EmployeeKey AS VARCHAR) AS path, [EmployeeKey] AS items
  FROM Employee WHERE ParentEmployeeKey IS NULL
  UNION ALL
  SELECT e.EmployeeKey, e.ParentEmployeeKey, p.path || '|' || CAST(e.EmployeeKey AS VARCHAR), list_append(p.items, e.EmployeeKey)
  FROM Employee e JOIN p ON e.ParentEmployeeKey = p.EmployeeKey),
s AS (
  SELECT s.EmployeeKey, s.Quantity * s."Net Price" AS amt
  FROM Sales s JOIN "Date" d ON d."Date" = s."Order Date" WHERE d.Year = 2024)
SELECT e.EmployeeKey, e.Employee, e.ParentEmployeeKey, e.Title, p.path, len(p.items),
  (SELECT h.Employee FROM Employee h WHERE h.EmployeeKey = p.items[2]),
  CASE WHEN len(p.items) >= 2 THEN p.items[len(p.items) - 1] END,
  (SELECT SUM(amt) FROM s WHERE s.EmployeeKey = e.EmployeeKey),
  (SELECT SUM(amt) FROM s JOIN p q ON q.EmployeeKey = s.EmployeeKey WHERE list_contains(q.items, e.EmployeeKey))
FROM Employee e JOIN p ON p.EmployeeKey = e.EmployeeKey
ORDER BY e.EmployeeKey
