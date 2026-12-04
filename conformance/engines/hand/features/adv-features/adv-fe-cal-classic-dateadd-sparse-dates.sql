-- classic DATEADD on 'Date'[Date] over a range of dates: its first date, if the first of its month in the column, goes to
-- the shifted month's first day, else shifts; its last, if the last of its month in the column, to the shifted month's last
-- day, else shifts; the result is the column's dates between
WITH dm AS (SELECT "Date", "Month",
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
r AS (
  SELECT m."Month",
    (SELECT string_agg(strftime("Date", '%Y-%m-%d'), ',' ORDER BY "Date") FROM sh WHERE sh."Month" = m."Month" AND iv = INTERVAL 1 MONTH) AS back_month,
    (SELECT string_agg(strftime("Date", '%Y-%m-%d'), ',' ORDER BY "Date") FROM sh WHERE sh."Month" = m."Month" AND iv = INTERVAL 1 YEAR) AS last_year
  FROM (SELECT DISTINCT "Month" FROM "Date") m
)
SELECT * FROM r WHERE COALESCE(back_month, last_year) IS NOT NULL ORDER BY "Month"
