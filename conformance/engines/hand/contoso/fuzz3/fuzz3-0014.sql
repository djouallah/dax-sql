-- Each city (Customer's blank row too) with its target (many-to-many on City).
WITH c AS (SELECT DISTINCT City FROM Customer UNION ALL SELECT NULL)
SELECT c.City, (SELECT sum(t.Target) FROM CityTarget t WHERE t.City = c.City) AS m0 FROM c
QUALIFY row_number() OVER (ORDER BY m0 DESC NULLS LAST, City ASC NULLS FIRST) <= 5
