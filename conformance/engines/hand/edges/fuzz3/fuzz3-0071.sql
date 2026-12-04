-- TOPN(3, SUMMARIZECOLUMNS(Product[Brand], m0), [m0], ASC): Product filters no path to Date, so m0
-- is the same for every brand: the distinct months of the whole months 4 months before every date
-- (PARALLELPERIOD from the first to the last date). VALUES(Product[Brand]) has the blank brand
-- (a product with none, and Product's blank row). TOPN keeps every row tied with the third.
WITH pp AS (
  SELECT (date_trunc('month', min("Date")) - INTERVAL 4 MONTH)::date AS p0,
         (date_trunc('month', max("Date")) - INTERVAL 3 MONTH - INTERVAL 1 DAY)::date AS p1 FROM "Date"
),
m AS (SELECT count(DISTINCT "Month") AS m0 FROM "Date", pp WHERE "Date" BETWEEN p0 AND p1),
r AS (SELECT b.brand, m.m0 FROM (SELECT "Brand" AS brand FROM Product UNION SELECT NULL) b, m)
SELECT brand, m0 FROM r
WHERE m0 <= (SELECT m0 FROM r ORDER BY m0 LIMIT 1 OFFSET 2)
