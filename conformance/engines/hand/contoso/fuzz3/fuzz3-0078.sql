-- Each color (blank row too): length of all colors (blank row too) joined by ',', no transition; top 5.
WITH c AS (SELECT DISTINCT Color FROM Product UNION ALL SELECT NULL),
l AS (SELECT sum(length(coalesce(Color, ''))) + count(*) - 1 AS n FROM c)
SELECT Color, n FROM c, l QUALIFY rank() OVER (ORDER BY n DESC, Color ASC NULLS FIRST) <= 5
