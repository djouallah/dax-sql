-- By year: sales; SUMX over Sales rows of the measure (a row's transition takes every identical
-- row: k identical rows count k*k times); the largest such row value.
WITH s AS (SELECT s.*, d.Year FROM Sales s JOIN "Date" d ON d."Date" = s."Order Date"),
r AS (
  SELECT Year, count(*) AS k, SUM(Quantity * "Net Price") AS amt FROM s
  GROUP BY "Order Number", "Line Number", "Order Date", "Delivery Date", ProductKey, CustomerKey, EmployeeKey, CurrencyCode, Quantity, "Net Price", "Unit Cost", Year)
SELECT Year, SUM(amt), SUM(k * amt), MAX(amt) FROM r GROUP BY Year ORDER BY Year
