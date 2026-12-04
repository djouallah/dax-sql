-- Contoso's targets (the brand filter reaches Target over the many-to-many on Brand) per Year and
-- Store; Year and Store from two tables: every pair (blank rows of Date and Store too), as the
-- gaps-as-zero average is never blank; per pair the months of the year (VALUES of YearMonth):
-- the average of the months with a target, of every month (blank as 0), their count, the least
WITH years AS (
  SELECT DISTINCT Year FROM "Date" UNION SELECT NULL
), stores AS (
  SELECT DISTINCT Store FROM Store UNION SELECT NULL
), months AS (
  SELECT DISTINCT Year, YearMonth FROM "Date" UNION ALL SELECT NULL, NULL
), t AS (
  SELECT d.Year, d.YearMonth, st.Store, t.Target
  FROM Target AS t
  LEFT JOIN "Date" AS d ON d."Date" = t."Date"
  LEFT JOIN Store AS st ON st.StoreKey = t.StoreKey
  WHERE t.Brand = 'Contoso'
), cell AS (
  SELECT y.Year, s.Store, m.YearMonth,
    (SELECT SUM(t.Target) FROM t WHERE t.YearMonth IS NOT DISTINCT FROM m.YearMonth AND t.Store IS NOT DISTINCT FROM s.Store) AS mt
  FROM years AS y CROSS JOIN stores AS s JOIN months AS m ON m.Year IS NOT DISTINCT FROM y.Year
)
SELECT Year, Store, SUM(mt), CAST(AVG(mt) AS DECIMAL(18, 4)), CAST(AVG(coalesce(mt, 0)) AS DECIMAL(18, 4)), nullif(COUNT(mt), 0), MIN(mt)
FROM cell
GROUP BY Year, Store
ORDER BY Year NULLS FIRST, Store IS NOT NULL, strip_accents(lower(Store)), Store
