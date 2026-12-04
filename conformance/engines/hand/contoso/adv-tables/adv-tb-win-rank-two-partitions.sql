WITH r AS (SELECT DISTINCT CategoryKey, Color, Name, Price FROM Product UNION SELECT NULL, NULL, NULL, NULL),
k AS (SELECT *, dense_rank() OVER (PARTITION BY CategoryKey, Color ORDER BY Price DESC NULLS LAST) AS r FROM r)
SELECT CategoryKey, Color, Name, Price, r FROM k ORDER BY CategoryKey NULLS FIRST, Color NULLS FIRST, r
