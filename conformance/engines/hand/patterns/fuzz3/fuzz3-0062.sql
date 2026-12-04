-- Groups (Year, Brand) of Sales; Budget is filtered by the year only (through YearMonth, many to
-- many), not by the brand; the customers of the group's sales.
WITH g AS (SELECT d.Year, p.Brand, count(DISTINCT s.CustomerKey) AS custs
           FROM Sales s JOIN "Date" d ON d."Date" = s."Order Date" JOIN Product p USING (ProductKey) GROUP BY ALL)
SELECT g.Year, g.Brand,
  (SELECT min(b.Budget) FROM Budget b WHERE b.YearMonth IN (SELECT YearMonth FROM "Date" WHERE Year = g.Year)),
  g.custs
FROM g
