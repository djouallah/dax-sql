-- 2024 sales of the two brands that sold most in 2024 (ties kept), by brand and country.
WITH s AS (
  SELECT p.Brand, k.Country, s.Quantity * s."Net Price" AS amt
  FROM Sales s JOIN "Date" d ON d.Date = s."Order Date" JOIN Product p ON p.ProductKey = s.ProductKey
  JOIN Customer k ON k.CustomerKey = s.CustomerKey WHERE d.Year = 2024),
b AS (SELECT Brand, sum(amt) AS amt FROM s GROUP BY Brand),
top AS (SELECT Brand FROM b WHERE amt >= (SELECT amt FROM b ORDER BY amt DESC LIMIT 1 OFFSET 1))
SELECT Brand, Country, sum(amt) FROM s WHERE Brand IN (SELECT Brand FROM top) GROUP BY ALL ORDER BY Brand, Country
