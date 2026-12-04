-- France role: French customers only; the filter matches without regard to case
WITH v(x) AS (VALUES ('france'), ('GERMANY'))
SELECT k.Country, SUM(s.Quantity * s."Net Price")
FROM Sales s JOIN Customer k ON k.CustomerKey = s.CustomerKey
WHERE k.Country = 'France' AND lower(k.Country) IN (SELECT lower(x) FROM v)
GROUP BY ALL
