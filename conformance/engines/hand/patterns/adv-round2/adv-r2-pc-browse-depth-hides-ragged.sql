-- Employee paths from the root; level columns repeat the last name past an employee's depth. Per
-- level combination with subtotals: sales, blank when the browsed depth (levels in scope) exceeds
-- the deepest employee of the group.
WITH RECURSIVE p AS (
  SELECT EmployeeKey, [EmployeeKey] AS path FROM Employee WHERE ParentEmployeeKey IS NULL
  UNION ALL
  SELECT e.EmployeeKey, list_append(p.path, e.EmployeeKey) FROM Employee e JOIN p ON e.ParentEmployeeKey = p.EmployeeKey),
e AS (SELECT p.EmployeeKey, len(p.path) AS depth, n1.Employee AS l1,
        coalesce(n2.Employee, n1.Employee) AS l2, coalesce(n3.Employee, n2.Employee, n1.Employee) AS l3
      FROM p JOIN Employee n1 ON n1.EmployeeKey = p.path[1]
      LEFT JOIN Employee n2 ON n2.EmployeeKey = p.path[2]
      LEFT JOIN Employee n3 ON n3.EmployeeKey = p.path[3]),
es AS (SELECT e.*, (SELECT sum(Quantity * "Net Price") FROM Sales s WHERE s.EmployeeKey = e.EmployeeKey) AS amt FROM e),
g AS (SELECT l1, grouping(l1) = 1 AS t1, l2, grouping(l2) = 1 AS t2, l3, grouping(l3) = 1 AS t3,
        3 - grouping(l1) - grouping(l2) - grouping(l3) AS browse, max(depth) AS depth, sum(amt) AS amt
      FROM es GROUP BY GROUPING SETS ((l1, l2, l3), (l1, l2), (l1), ())),
r AS (SELECT l1, t1, l2, t2, l3, t3, CASE WHEN browse <= depth THEN amt END AS v FROM g)
SELECT l1, l2, l3, t1, t2, t3, v FROM r WHERE v IS NOT NULL ORDER BY t1, l1, t2, l2, t3, l3
