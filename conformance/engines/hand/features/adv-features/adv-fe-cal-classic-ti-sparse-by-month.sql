-- column-based: DATEADD / SAMEPERIODLASTYEAR over a month's dates: the first, being the first of its month in the column, goes
-- to the shifted month's first day, the last, the last of its month, to the shifted month's last day, the column's dates
-- between; PREVIOUSMONTH the calendar month before the first date's; TOTALYTD the year of the last date
WITH s AS (SELECT "Date", SUM("Amount") AS amt FROM "Sales" GROUP BY ALL),
dm AS (SELECT "Date", "Month",
    "Date" = MIN("Date") OVER (PARTITION BY date_trunc('month', "Date")) AS is_first,
    "Date" = MAX("Date") OVER (PARTITION BY date_trunc('month', "Date")) AS is_last
  FROM "Date"),
rng AS (
  SELECT "Month", k.iv, MIN("Date") AS lo, MAX("Date") AS hi, COUNT(*) AS cnt,
    bool_or(is_first AND "Date" = lo0) AS lo_first, bool_or(is_last AND "Date" = hi0) AS hi_last
  FROM (SELECT *, MIN("Date") OVER (PARTITION BY "Month") AS lo0, MAX("Date") OVER (PARTITION BY "Month") AS hi0 FROM dm) x
  CROSS JOIN (VALUES (INTERVAL 1 MONTH), (INTERVAL 1 YEAR)) k(iv)
  GROUP BY ALL
),
bounds AS (
  SELECT "Month", iv,
    CASE WHEN cnt > 1 AND lo_first THEN CAST(date_trunc('month', lo - iv) AS DATE) ELSE CAST(lo - iv AS DATE) END AS ts,
    CASE WHEN cnt > 1 AND hi_last THEN last_day(CAST(hi - iv AS DATE)) ELSE CAST(hi - iv AS DATE) END AS te
  FROM rng
),
sh AS (SELECT b."Month", b.iv, d."Date" FROM bounds b JOIN "Date" d ON d."Date" BETWEEN b.ts AND b.te),
g AS (SELECT "Month", MIN("Date") AS mind, MAX("Date") AS maxd FROM "Date" GROUP BY ALL),
r AS (
  SELECT g."Month",
    (SELECT SUM(amt) FROM s JOIN "Date" x USING ("Date") WHERE x."Month" = g."Month") AS sales,
    (SELECT SUM(amt) FROM s WHERE s."Date" IN (SELECT "Date" FROM sh WHERE sh."Month" = g."Month" AND iv = INTERVAL 1 YEAR)) AS sply,
    (SELECT SUM(amt) FROM s WHERE s."Date" IN (SELECT "Date" FROM sh WHERE sh."Month" = g."Month" AND iv = INTERVAL 1 MONTH)) AS da,
    (SELECT SUM(amt) FROM s JOIN "Date" x USING ("Date") WHERE date_trunc('month', x."Date") = date_trunc('month', g.mind) - INTERVAL 1 MONTH) AS pm,
    (SELECT SUM(amt) FROM s JOIN "Date" x USING ("Date") WHERE year(x."Date") = year(g.maxd) AND x."Date" <= g.maxd) AS ytd
  FROM g
)
SELECT * FROM r WHERE COALESCE(sales, sply, da, pm, ytd) IS NOT NULL ORDER BY "Month"
