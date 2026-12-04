-- Role France: Sales of French customers. Per employee and year: own sales, and the team's (the
-- employee and everyone below in the parent-child tree).
WITH RECURSIVE t AS (
  SELECT EmployeeKey AS head, EmployeeKey FROM Employee
  UNION ALL
  SELECT t.head, e.EmployeeKey FROM Employee e JOIN t ON e.ParentEmployeeKey = t.EmployeeKey),
s AS (SELECT sa.EmployeeKey, d.Year, sa.Quantity * sa."Net Price" AS a
      FROM Sales sa JOIN Customer c USING (CustomerKey) JOIN "Date" d ON d."Date" = sa."Order Date"
      WHERE c.Country = 'France'),
y AS (SELECT DISTINCT Year FROM "Date"),
r AS (SELECT e.Employee, e.Title, y.Year,
  (SELECT sum(a) FROM s WHERE s.EmployeeKey = e.EmployeeKey AND s.Year = y.Year) AS own,
  (SELECT sum(a) FROM s WHERE s.Year = y.Year AND s.EmployeeKey IN (SELECT EmployeeKey FROM t WHERE t.head = e.EmployeeKey)) AS team
  FROM Employee e CROSS JOIN y)
SELECT * FROM r WHERE own IS NOT NULL OR team IS NOT NULL ORDER BY Employee, Year
