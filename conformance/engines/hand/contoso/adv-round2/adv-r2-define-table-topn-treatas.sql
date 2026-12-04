-- The two customers with the most sales overall; by year (with Date's blank row): their sales, all
-- sales, and the number of them.
WITH tc AS (SELECT c.Customer FROM Customer c LEFT JOIN Sales s ON s.CustomerKey = c.CustomerKey
            GROUP BY c.Customer ORDER BY sum(s.Amount) DESC NULLS LAST, c.Customer LIMIT 2),
f AS (SELECT s.Amount, c.Customer, d.Year FROM Sales s JOIN Customer c ON c.CustomerKey = s.CustomerKey JOIN "Date" d ON d.Date = s.OrderDate),
years AS (SELECT DISTINCT Year FROM "Date" UNION ALL SELECT NULL)
SELECT y.Year, (SELECT sum(Amount) FROM f WHERE f.Year = y.Year AND f.Customer IN (SELECT Customer FROM tc)),
  (SELECT sum(Amount) FROM f WHERE f.Year = y.Year), (SELECT count(*) FROM tc)
FROM years y ORDER BY y.Year NULLS FIRST
