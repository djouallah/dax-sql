-- cities matched without regard to case; per (Country, City)
WITH v(x) AS (VALUES ('BERLIN'), ('boston'))
SELECT k.Country, k.City, SUM(s.Quantity * s."Net Price")
FROM Sales s JOIN Customer k ON k.CustomerKey = s.CustomerKey
WHERE lower(k.City) IN (SELECT lower(x) FROM v)
GROUP BY ALL ORDER BY k.Country, k.City
