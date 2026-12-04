-- The guarded budget shows only when the selected days are whole months; the raw budget takes every
-- month the days touch.
WITH dim AS (SELECT YearMonth, COUNT(*) AS n FROM "Date" GROUP BY YearMonth),
     periods AS (
  SELECT 1 AS k, 'February 2024' AS period, "Date" AS dt, YearMonth FROM "Date" WHERE YearMonth = 202402
  UNION ALL
  SELECT 2, 'First week of February 2024', "Date", YearMonth FROM "Date" WHERE "Date" BETWEEN DATE '2024-02-01' AND DATE '2024-02-07'
  UNION ALL
  SELECT 3, 'Q1 2024', "Date", YearMonth FROM "Date" WHERE "Year" = 2024 AND Quarter = 1),
     g AS (
  SELECT k, period, COUNT(*) AS sel,
         (SELECT SUM(n) FROM dim WHERE dim.YearMonth IN (SELECT YearMonth FROM periods p2 WHERE p2.k = periods.k)) AS whole,
         (SELECT SUM(Budget) FROM Budget b WHERE b.YearMonth IN (SELECT YearMonth FROM periods p2 WHERE p2.k = periods.k)) AS raw
  FROM periods GROUP BY k, period)
SELECT period, CASE WHEN sel = whole THEN raw END, raw FROM g ORDER BY k
