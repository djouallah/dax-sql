-- Each employee with the second key from its path's end.
WITH RECURSIVE p AS (
  SELECT EmployeeKey, CAST(EmployeeKey AS VARCHAR) AS path FROM Employee WHERE ParentEmployeeKey IS NULL
  UNION ALL
  SELECT e.EmployeeKey, p.path || '|' || CAST(e.EmployeeKey AS VARCHAR)
  FROM Employee e JOIN p ON e.ParentEmployeeKey = p.EmployeeKey
)
SELECT e.Employee,
  CASE WHEN len(string_split(p.path, '|')) >= 2 THEN CAST(string_split(p.path, '|')[len(string_split(p.path, '|')) - 1] AS BIGINT) END
FROM Employee e JOIN p ON p.EmployeeKey = e.EmployeeKey
