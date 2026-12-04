-- RedOnly: Product holds the red products. Per quarter and date (blank rows included, every pair),
-- the rank of the unfiltered product count among the categories' (blank row included) counts.
WITH p AS (SELECT * FROM Product WHERE Color = 'Red'),
cats AS (SELECT CategoryKey FROM Category UNION ALL SELECT NULL),
cnt AS (SELECT (SELECT NULLIF(count(*), 0) FROM p WHERE p.CategoryKey = cats.CategoryKey) AS v FROM cats),
cur AS (SELECT NULLIF(count(*), 0) AS v FROM p),
rk AS (SELECT 1 + (SELECT count(*) FROM cnt WHERE coalesce(cnt.v, 0) > coalesce(cur.v, 0)) AS m0 FROM cur),
q AS (SELECT DISTINCT Quarter FROM "Date" UNION ALL SELECT NULL),
d AS (SELECT DISTINCT "Date" FROM "Date" UNION ALL SELECT NULL)
SELECT q.Quarter, d."Date", rk.m0 FROM q, d, rk
