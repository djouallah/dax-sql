-- Every expression IGNOREd: no row is removed for being blank, every name stays (Product's blank row too).
WITH a AS (SELECT ProductKey, sum(Amount) AS amt FROM Sales GROUP BY ALL)
SELECT p.Name, a.amt FROM Product p LEFT JOIN a USING (ProductKey)
UNION ALL SELECT NULL, NULL
ORDER BY 1 NULLS FIRST
