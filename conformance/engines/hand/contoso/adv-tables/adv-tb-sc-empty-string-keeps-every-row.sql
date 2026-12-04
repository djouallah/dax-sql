-- "" & [Sales Amount] per product name (Product's blank row included): never blank, so every name stays.
WITH a AS (SELECT ProductKey, sum(Amount) AS amt FROM Sales GROUP BY ALL),
v AS (SELECT p.Name, a.amt FROM Product p LEFT JOIN a USING (ProductKey) UNION ALL SELECT NULL, NULL)
SELECT Name, coalesce(CASE WHEN contains(amt::VARCHAR, '.') THEN rtrim(rtrim(amt::VARCHAR, '0'), '.') ELSE amt::VARCHAR END, '')
FROM v ORDER BY Name NULLS FIRST
