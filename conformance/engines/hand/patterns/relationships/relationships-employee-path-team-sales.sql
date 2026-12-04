-- PATH from the root down to each employee; the team is every employee whose path holds the key.
WITH RECURSIVE p(EmployeeKey, path, lst) AS (
  SELECT EmployeeKey, EmployeeKey::VARCHAR, [EmployeeKey] FROM Employee WHERE ParentEmployeeKey IS NULL
  UNION ALL
  SELECT e.EmployeeKey, p.path || '|' || e.EmployeeKey, list_append(p.lst, e.EmployeeKey)
  FROM Employee e JOIN p ON e.ParentEmployeeKey = p.EmployeeKey),
es AS (SELECT s.EmployeeKey, sum(s.Quantity * s."Net Price") AS a
       FROM Sales s JOIN "Date" d ON d.Date = s."Order Date" WHERE d.Year = 2024 GROUP BY ALL)
SELECT e.EmployeeKey, e.Employee, e.ParentEmployeeKey, e.Title, p.path, len(p.lst),
  CASE WHEN len(p.lst) >= 2 THEN p.lst[2] END,
  CASE WHEN len(p.lst) >= 2 THEN p.lst[len(p.lst) - 1] END,
  (SELECT a FROM es WHERE es.EmployeeKey = e.EmployeeKey),
  (SELECT sum(es.a) FROM es JOIN p t ON t.EmployeeKey = es.EmployeeKey WHERE list_contains(t.lst, e.EmployeeKey))
FROM Employee e JOIN p USING (EmployeeKey)
ORDER BY e.EmployeeKey
