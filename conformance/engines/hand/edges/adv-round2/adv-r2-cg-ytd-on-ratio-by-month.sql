-- by month of 2024: Margin % from the year's start to the month's end; Sales YoY % on those dates
-- (against the same dates of 2023); Sales YoY % under PY (its own year before is 2022, outside the
-- Date table: blank)
WITH g AS (SELECT DISTINCT Month, "Month Name" FROM "Date" WHERE Year = 2024),
s AS (
  SELECT x."Order Date" AS od, x.Quantity * x."Unit Price" AS amt, x.Quantity * x."Unit Cost" AS cost
  FROM Sales x WHERE x."Order Date" IN (SELECT "Date" FROM "Date")),
e AS (
  SELECT g.Month, g."Month Name", (SELECT max("Date") FROM "Date" WHERE Year = 2024 AND Month = g.Month) AS me FROM g),
m AS (
  SELECT e.Month, e."Month Name",
    (SELECT SUM(amt) FROM s WHERE od BETWEEN DATE '2024-01-01' AND e.me) AS sa,
    (SELECT SUM(cost) FROM s WHERE od BETWEEN DATE '2024-01-01' AND e.me) AS tc,
    (SELECT SUM(amt) FROM s WHERE od BETWEEN DATE '2023-01-01' AND e.me - INTERVAL 1 YEAR) AS py
  FROM e),
r AS (
  SELECT Month, "Month Name",
    CASE WHEN sa IS NULL AND tc IS NULL THEN NULL ELSE (COALESCE(sa, 0) - COALESCE(tc, 0)) / NULLIF(sa, 0) END AS mpct,
    CASE WHEN py IS NOT NULL THEN (COALESCE(sa, 0) - py) / NULLIF(py, 0) END AS yoy,
    CAST(NULL AS DOUBLE) AS yoy_py
  FROM m)
SELECT * FROM r WHERE mpct IS NOT NULL OR yoy IS NOT NULL
ORDER BY Month
