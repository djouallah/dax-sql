-- Employee paths from the root; levels 1 to 3 the names at those positions (blank past the
-- employee's depth). Sales and orders per level combination with subtotals.
WITH RECURSIVE p AS (
  SELECT EmployeeKey, [EmployeeKey] AS path FROM Employee WHERE ParentEmployeeKey IS NULL
  UNION ALL
  SELECT e.EmployeeKey, list_append(p.path, e.EmployeeKey) FROM Employee e JOIN p ON e.ParentEmployeeKey = p.EmployeeKey),
e AS (SELECT p.EmployeeKey, n1.Employee AS l1, n2.Employee AS l2, n3.Employee AS l3
      FROM p LEFT JOIN Employee n1 ON n1.EmployeeKey = p.path[1]
      LEFT JOIN Employee n2 ON n2.EmployeeKey = p.path[2]
      LEFT JOIN Employee n3 ON n3.EmployeeKey = p.path[3]),
es AS (SELECT e.l1, e.l2, e.l3, s."Order Number", s.Quantity * s."Net Price" AS a FROM e LEFT JOIN Sales s USING (EmployeeKey)),
g AS (SELECT l1, grouping(l1) = 1 AS t1, l2, grouping(l2) = 1 AS t2, l3, grouping(l3) = 1 AS t3,
        sum(a) AS amt, NULLIF(count(DISTINCT "Order Number"), 0) AS o
      FROM es GROUP BY GROUPING SETS ((l1, l2, l3), (l1, l2), (l1), ()))
SELECT l1, l2, l3, t1, t2, t3, amt, o FROM g WHERE amt IS NOT NULL OR o IS NOT NULL
ORDER BY t1, l1 NULLS FIRST, t2, l2 NULLS FIRST, t3, l3 NULLS FIRST
