-- TREATAS matches the countries without regard to case; spaces are kept, so only GERMANY matches
WITH v(x) AS (VALUES ('france '), (' Germany'), ('GERMANY'))
SELECT k.Country, SUM(s.Quantity * s."Net Price")
FROM Sales s JOIN Customer k ON k.CustomerKey = s.CustomerKey
WHERE lower(k.Country) IN (SELECT lower(x) FROM v)
GROUP BY ALL ORDER BY k.Country
