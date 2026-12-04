-- grouped by Month the selection is at month granularity: DATEADD a month back gives the whole previous month of the
-- table, whatever the extension
WITH s AS (SELECT "Date", SUM("Amount") AS amt FROM "Sales" GROUP BY ALL),
months AS (SELECT "Month", LAG("Month") OVER (ORDER BY "Month") AS prev FROM (SELECT DISTINCT "Month" FROM "Date")),
ms AS (SELECT d."Month", SUM(amt) AS amt FROM "Date" d JOIN s USING ("Date") GROUP BY ALL),
r AS (
  SELECT m."Month",
    (SELECT amt FROM ms WHERE ms."Month" = m."Month") AS sales,
    (SELECT amt FROM ms WHERE ms."Month" = m.prev) AS pm_precise,
    (SELECT amt FROM ms WHERE ms."Month" = m.prev) AS pm_extending,
    (SELECT amt FROM ms WHERE ms."Month" = m.prev) AS pm_endaligned
  FROM months m
)
SELECT * FROM r WHERE COALESCE(sales, pm_precise, pm_extending, pm_endaligned) IS NOT NULL ORDER BY "Month"
