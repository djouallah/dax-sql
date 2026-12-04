-- Each employee's path from the root; grouped by its second item (blank for the root), with
-- members, their sales, the deepest depth and the members with a parent.
WITH RECURSIVE p AS (
  SELECT EmployeeKey, [EmployeeKey] AS path FROM Employee WHERE ParentEmployeeKey IS NULL
  UNION ALL
  SELECT e.EmployeeKey, list_append(p.path, e.EmployeeKey) FROM Employee e JOIN p ON e.ParentEmployeeKey = p.EmployeeKey),
s AS (SELECT EmployeeKey, sum(Quantity * "Net Price") AS amt FROM Sales GROUP BY 1),
l AS (
  SELECT p.EmployeeKey, CASE WHEN len(path) >= 2 THEN path[2] END AS k2, len(path) AS depth,
    CASE WHEN len(path) >= 2 THEN path[len(path) - 1] END AS parent, s.amt
  FROM p LEFT JOIN s USING (EmployeeKey)),
g AS (
  SELECT k2, CAST(k2 AS VARCHAR) AS t2, count(*) AS members, sum(amt) AS team, max(depth) AS maxd, nullif(count(parent), 0) AS withp
  FROM l GROUP BY k2)
SELECT g.*, e.Employee FROM g LEFT JOIN Employee e ON e.EmployeeKey = g.k2 ORDER BY k2 NULLS FIRST
