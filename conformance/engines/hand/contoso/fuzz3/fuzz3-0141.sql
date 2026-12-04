-- No CALCULATE: every category (blank row included) counts all cities.
WITH c AS (SELECT Category FROM Category UNION ALL SELECT NULL)
SELECT c.Category, (SELECT count(DISTINCT City) FROM Customer) AS m0 FROM c
ORDER BY m0 DESC, Category ASC NULLS FIRST LIMIT 5
