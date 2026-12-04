-- No context transition: every brand gets the length of all brands (blank row first) joined by ','.
WITH b AS (SELECT DISTINCT Brand FROM Product UNION ALL SELECT NULL),
     l AS (SELECT length(string_agg(coalesce(Brand, ''), ',')) AS m0 FROM b)
SELECT b.Brand, l.m0 FROM b, l ORDER BY l.m0 DESC, b.Brand ASC NULLS FIRST LIMIT 5
