-- each city (the blank row's blank too) and the next one in collation order
WITH c AS (SELECT DISTINCT City FROM (SELECT City FROM Customer UNION ALL SELECT NULL))
SELECT City, lead(City) OVER (ORDER BY City COLLATE en_us NULLS FIRST) FROM c
ORDER BY City COLLATE en_us NULLS FIRST
