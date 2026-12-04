-- VALUES(Product[Color]): the colors, a blank one among them, and the blank row's (blank too)
-- FIRSTNONBLANK and LASTNONBLANK skip a blank value of the column
WITH v AS (SELECT DISTINCT "Color" AS c FROM (SELECT "Color" FROM "Product" UNION ALL SELECT NULL)),
o AS (SELECT v.c, (SELECT MIN(p."Color Order") FROM "Product" p WHERE p."Color" IS NOT DISTINCT FROM v.c) AS ord FROM v)
SELECT string_agg(COALESCE(c, ''), ',' ORDER BY c NULLS FIRST),
       (SELECT string_agg(COALESCE(c, ''), ',' ORDER BY ord NULLS FIRST) FROM o),
       MIN(c), MAX(c),
       (SELECT MIN(c) FROM v),
       (SELECT MAX(c) FROM v)
FROM v
