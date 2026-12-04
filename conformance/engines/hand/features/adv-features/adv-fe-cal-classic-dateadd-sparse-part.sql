-- classic DATEADD over a range of dates (see adv-fe-cal-classic-dateadd-sparse-dates); one date alone just shifts
WITH dm AS (SELECT "Date",
    "Date" = MIN("Date") OVER (PARTITION BY date_trunc('month', "Date")) AS is_first,
    "Date" = MAX("Date") OVER (PARTITION BY date_trunc('month', "Date")) AS is_last
  FROM "Date"),
sel AS (
  SELECT 1 AS g, * FROM dm WHERE "Date" IN (DATE '2024-02-26', DATE '2024-02-27')
  UNION ALL SELECT 2, * FROM dm WHERE "Date" IN (DATE '2025-01-25', DATE '2025-01-26')
  UNION ALL SELECT 3, * FROM dm WHERE "Date" = DATE '2025-01-26'
),
rng AS (
  SELECT g, MIN("Date") AS lo, MAX("Date") AS hi, COUNT(*) AS cnt,
    bool_or(is_first AND "Date" = lo0) AS lo_first, bool_or(is_last AND "Date" = hi0) AS hi_last
  FROM (SELECT *, MIN("Date") OVER (PARTITION BY g) AS lo0, MAX("Date") OVER (PARTITION BY g) AS hi0 FROM sel) GROUP BY g
),
bounds AS (
  SELECT g,
    CASE WHEN cnt > 1 AND lo_first THEN CAST(date_trunc('month', lo - INTERVAL 1 MONTH) AS DATE) ELSE CAST(lo - INTERVAL 1 MONTH AS DATE) END AS ts,
    CASE WHEN cnt > 1 AND hi_last THEN last_day(CAST(hi - INTERVAL 1 MONTH AS DATE)) ELSE CAST(hi - INTERVAL 1 MONTH AS DATE) END AS te
  FROM rng
),
sh AS (SELECT b.g, d."Date" FROM bounds b JOIN "Date" d ON d."Date" BETWEEN b.ts AND b.te)
SELECT
  (SELECT string_agg(strftime("Date", '%Y-%m-%d'), ',' ORDER BY "Date") FROM sh WHERE g = 1) AS first_two,
  (SELECT string_agg(strftime("Date", '%Y-%m-%d'), ',' ORDER BY "Date") FROM sh WHERE g = 2) AS last_two,
  (SELECT string_agg(strftime("Date", '%Y-%m-%d'), ',' ORDER BY "Date") FROM sh WHERE g = 3) AS last_alone
