-- Each employee with the number of keys in its path.
WITH RECURSIVE p AS (
  SELECT EmployeeKey, CAST(EmployeeKey AS VARCHAR) AS path FROM Employee WHERE ParentEmployeeKey IS NULL
  UNION ALL
  SELECT e.EmployeeKey, p.path || '|' || CAST(e.EmployeeKey AS VARCHAR)
  FROM Employee e JOIN p ON e.ParentEmployeeKey = p.EmployeeKey
)
SELECT e.Employee, len(string_split(p.path, '|'))
FROM Employee e JOIN p ON p.EmployeeKey = e.EmployeeKey
