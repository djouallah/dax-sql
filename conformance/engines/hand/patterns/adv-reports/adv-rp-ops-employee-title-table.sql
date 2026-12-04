-- Title > Employee with subtotals, Year 2024: sales, orders, and all-time sales (the date relationship switched off).
WITH f AS (SELECT e.Title, e.Employee, d.Year AS y, s."Order Number" AS o, s.Quantity * s."Net Price" AS amt
           FROM Sales s JOIN Employee e USING (EmployeeKey) JOIN "Date" d ON d."Date" = s."Order Date")
SELECT Title, Employee, grouping(Title) = 1 AS t0, grouping(Employee) = 1 AS t1,
  sum(amt) FILTER (WHERE y = 2024), nullif(count(DISTINCT o) FILTER (WHERE y = 2024), 0), sum(amt)
FROM f GROUP BY ROLLUP (Title, Employee)
ORDER BY t0 DESC, Title, t1 DESC, Employee
