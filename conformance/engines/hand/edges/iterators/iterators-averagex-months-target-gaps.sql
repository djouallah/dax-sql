-- By 'Date'[Year] x Store[Store] (each with its blank row: target dates past the Date table, store
-- keys not in Store): the target, and over the year's months (the blank year: one blank month) the
-- average, average with gaps as 0, count and minimum of the monthly targets. The + 0 column is
-- never blank, so every year x store cell shows. A decimal (currency) average: 4 places.
WITH t AS (
  SELECT d.Year, d.YearMonth, st.Store, x.Target
  FROM Target x
  LEFT JOIN "Date" d ON d."Date" = x."Date"
  LEFT JOIN Store st ON st.StoreKey = x.StoreKey),
months AS (SELECT DISTINCT Year, YearMonth FROM "Date" UNION ALL SELECT NULL, NULL),
years AS (SELECT DISTINCT Year FROM months),
stores AS (SELECT DISTINCT Store FROM Store UNION SELECT NULL),
cell AS (
  SELECT y.Year, s.Store, m.YearMonth,
    (SELECT SUM(Target) FROM t WHERE t.Year IS NOT DISTINCT FROM y.Year AND t.YearMonth IS NOT DISTINCT FROM m.YearMonth
       AND t.Store IS NOT DISTINCT FROM s.Store) AS tm
  FROM years y JOIN months m ON m.Year IS NOT DISTINCT FROM y.Year CROSS JOIN stores s)
SELECT Year, Store, SUM(tm), CAST(AVG(tm) AS DECIMAL(18, 4)), CAST(AVG(COALESCE(tm, 0)) AS DECIMAL(18, 4)), NULLIF(COUNT(tm), 0), MIN(tm)
FROM cell
GROUP BY Year, Store
ORDER BY Year NULLS FIRST, Store COLLATE en_us NULLS FIRST
