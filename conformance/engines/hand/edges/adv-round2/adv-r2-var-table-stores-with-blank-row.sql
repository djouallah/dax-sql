-- per year (and Date's blank row): the stores (and Store's blank row, the lines of unknown stores)
-- with fewer than 100 lines that year, none counting as fewer; their count, their lines and their
-- quantity on lines of more than one unit, as text joined by '|' (a blank as the empty string)
WITH y AS (SELECT DISTINCT Year FROM "Date" UNION ALL SELECT NULL),
x AS (
  SELECT d.Year, s.StoreKey AS sk, x.Quantity
  FROM Sales x LEFT JOIN "Date" d ON d."Date" = x."Order Date"
  LEFT JOIN Store s ON s.StoreKey = x.StoreKey),
k AS (SELECT StoreKey AS sk FROM Store UNION ALL SELECT NULL),
ys AS (
  SELECT y.Year, k.sk,
    (SELECT COUNT(*) FROM x WHERE x.Year IS NOT DISTINCT FROM y.Year AND x.sk IS NOT DISTINCT FROM k.sk) AS n,
    (SELECT SUM(Quantity) FROM x WHERE x.Year IS NOT DISTINCT FROM y.Year AND x.sk IS NOT DISTINCT FROM k.sk AND x.Quantity > 1) AS q
  FROM y, k),
r AS (SELECT Year, COUNT(*) AS c, SUM(n) AS n, SUM(q) AS q FROM ys WHERE n < 100 GROUP BY Year)
SELECT y.Year,
  COALESCE(CAST(r.c AS VARCHAR), '') || '|' || COALESCE(CAST(NULLIF(r.n, 0) AS VARCHAR), '') || '|' || COALESCE(CAST(r.q AS VARCHAR), '')
FROM y LEFT JOIN r ON r.Year IS NOT DISTINCT FROM y.Year
ORDER BY y.Year NULLS FIRST
