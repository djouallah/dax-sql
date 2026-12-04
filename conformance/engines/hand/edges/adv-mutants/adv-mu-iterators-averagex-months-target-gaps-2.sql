-- under the Europe role (Region = Europe: the stores of its countries; Store's blank row and the
-- targets of keys no store has are hidden): targets per Year and Store; every pair (Date's blank
-- row too), as the gaps-as-zero average is never blank; per pair the months of the year: the
-- average (a currency: 4 decimals) of the months with a target, of every month (blank as 0), their count, the least
WITH eu AS (
  SELECT st.StoreKey, st.Store FROM Store AS st
  JOIN Country AS c ON c.CountryKey = st.CountryKey JOIN Region AS r ON r.RegionKey = c.RegionKey
  WHERE r.Region = 'Europe'
), years AS (
  SELECT DISTINCT Year FROM "Date" UNION SELECT NULL
), stores AS (
  SELECT DISTINCT Store FROM eu
), months AS (
  SELECT DISTINCT Year, YearMonth FROM "Date" UNION ALL SELECT NULL, NULL
), t AS (
  SELECT d.YearMonth, eu.Store, t.Target
  FROM Target AS t
  LEFT JOIN "Date" AS d ON d."Date" = t."Date"
  JOIN eu ON eu.StoreKey = t.StoreKey
), cell AS (
  SELECT y.Year, s.Store, m.YearMonth,
    (SELECT SUM(t.Target) FROM t WHERE t.YearMonth IS NOT DISTINCT FROM m.YearMonth AND t.Store = s.Store) AS mt
  FROM years AS y CROSS JOIN stores AS s JOIN months AS m ON m.Year IS NOT DISTINCT FROM y.Year
)
SELECT Year, Store, SUM(mt), CAST(AVG(mt) AS DECIMAL(18, 4)), CAST(AVG(coalesce(mt, 0)) AS DECIMAL(18, 4)), nullif(COUNT(mt), 0), MIN(mt)
FROM cell
GROUP BY Year, Store
ORDER BY Year NULLS FIRST, strip_accents(lower(Store)), Store
