-- by order year: the fact's customer keys of the year (the blank key one of them) whose first order
-- ever is on or after the year's first date; the distinct keys with and without the blank one
WITH f AS (SELECT d.Year, x.CustomerKey AS ck FROM Sales x JOIN "Date" d ON d."Date" = x."Order Date"),
fst AS (SELECT CustomerKey AS ck, MIN("Order Date") AS first FROM Sales GROUP BY CustomerKey),
y AS (SELECT Year, MIN("Date") AS mind FROM "Date" GROUP BY Year),
k AS (SELECT DISTINCT Year, ck FROM f)
SELECT y.Year,
  NULLIF((SELECT COUNT(*) FROM k JOIN fst ON fst.ck IS NOT DISTINCT FROM k.ck WHERE k.Year = y.Year AND fst.first >= y.mind), 0),
  (SELECT COUNT(DISTINCT ck) + CASE WHEN bool_or(ck IS NULL) THEN 1 ELSE 0 END FROM f WHERE f.Year = y.Year) AS customers,
  (SELECT NULLIF(COUNT(DISTINCT ck), 0) FROM f WHERE f.Year = y.Year)
FROM y
WHERE EXISTS (SELECT 1 FROM f WHERE f.Year = y.Year)
ORDER BY y.Year
