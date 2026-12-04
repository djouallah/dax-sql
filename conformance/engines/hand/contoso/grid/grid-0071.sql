WITH n AS (SELECT Name FROM Product UNION SELECT NULL),
c AS (SELECT Name, count(*) AS c FROM Product GROUP BY Name),
r AS (SELECT n.Name, c.c FROM n LEFT JOIN c ON n.Name IS NOT DISTINCT FROM c.Name)
SELECT Name, c * 2 AS a, coalesce(c, 0) + 1 AS b, c AS c FROM r
