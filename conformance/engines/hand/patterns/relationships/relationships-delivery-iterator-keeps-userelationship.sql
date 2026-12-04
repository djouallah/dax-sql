-- 2024 quarters: sales by delivery date (USERELATIONSHIP holds in the iterator), and the best delivery day.
WITH s AS (SELECT "Delivery Date" AS dd, Quantity * "Net Price" AS a FROM Sales),
dd AS (SELECT d.Quarter, d.Date, (SELECT sum(a) FROM s WHERE s.dd = d.Date) AS a FROM "Date" d WHERE d.Year = 2024),
r AS (SELECT Quarter, sum(a) AS t, max(a) AS b FROM dd GROUP BY ALL)
SELECT Quarter, t, t, b FROM r WHERE COALESCE(t, b) IS NOT NULL
ORDER BY Quarter
