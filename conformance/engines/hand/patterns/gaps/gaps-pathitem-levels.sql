-- Each employee's path and its first three keys as integers.
WITH RECURSIVE p AS (
  SELECT EmployeeKey, CAST(EmployeeKey AS VARCHAR) AS path FROM Employee WHERE ParentEmployeeKey IS NULL
  UNION ALL
  SELECT e.EmployeeKey, p.path || '|' || CAST(e.EmployeeKey AS VARCHAR)
  FROM Employee e JOIN p ON e.ParentEmployeeKey = p.EmployeeKey
)
SELECT e.Employee, p.path,
  CAST(nullif(split_part(p.path, '|', 1), '') AS BIGINT),
  CAST(nullif(split_part(p.path, '|', 2), '') AS BIGINT),
  CAST(nullif(split_part(p.path, '|', 3), '') AS BIGINT)
FROM Employee e JOIN p ON p.EmployeeKey = e.EmployeeKey
