-- generationOf, 1 year to 2026-08-11 (wind): fuel blank or Diesel, per date
-- No fct_summary column is filtered, so [Generation MWh] / [Charging MWh] read fct_summary_daily, plus the
-- 5-minute rows (MW / 12) of dates after its newest day; BLANK + x = x, a date with both blank is dropped.
WITH lastd AS (SELECT max(CAST(date AS DATE)) AS d FROM fct_summary_daily),
cal AS (SELECT CAST(date AS DATE) AS date FROM dim_calendar
        WHERE CAST(date AS DATE) >= DATE '2026-07-28' AND CAST(date AS DATE) <= DATE '2026-08-11'),
daily AS (
  SELECT CAST(s.date AS DATE) AS date, sum(s.output_mwh) AS o, sum(s.charging_mwh) AS c
  FROM fct_summary_daily s LEFT JOIN dim_duid d ON d.DUID = s.DUID
  WHERE d.FuelSourceDescriptor = 'Wind' AND (d.FuelSourceDescriptor IS NULL OR d.FuelSourceDescriptor IN ('Diesel'))
  GROUP BY 1),
fivemin AS (
  SELECT CAST(s.date AS DATE) AS date, CAST(sum(greatest(s.mw, 0)) AS DOUBLE) / 12 AS o, CAST(sum(least(s.mw, 0)) AS DOUBLE) / 12 AS c
  FROM fct_summary s LEFT JOIN dim_duid d ON d.DUID = s.DUID, lastd
  WHERE CAST(s.date AS DATE) > lastd.d AND d.FuelSourceDescriptor = 'Wind' AND (d.FuelSourceDescriptor IS NULL OR d.FuelSourceDescriptor IN ('Diesel'))
  GROUP BY 1),
r AS (
  SELECT cal.date,
         CASE WHEN daily.o IS NULL AND fivemin.o IS NULL THEN NULL ELSE coalesce(daily.o, 0) + coalesce(fivemin.o, 0) END AS output,
         CASE WHEN daily.c IS NULL AND fivemin.c IS NULL THEN NULL ELSE coalesce(daily.c, 0) + coalesce(fivemin.c, 0) END AS charging
  FROM cal LEFT JOIN daily ON daily.date = cal.date LEFT JOIN fivemin ON fivemin.date = cal.date)
SELECT date, output, charging FROM r WHERE output IS NOT NULL OR charging IS NOT NULL ORDER BY date
