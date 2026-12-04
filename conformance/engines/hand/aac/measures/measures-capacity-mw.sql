-- [Capacity MW] per fuel, 2026-08-07..13: RegCapMW of the units with daily rows, or with 5-minute
-- rows after the newest whole day of fct_summary_daily.
WITH lw AS (SELECT max(date) AS d FROM fct_summary_daily),
ids AS (SELECT DUID FROM fct_summary_daily WHERE date BETWEEN DATE '2026-08-07' AND DATE '2026-08-13'
        UNION SELECT f.DUID FROM fct_summary f, lw WHERE f.date BETWEEN DATE '2026-08-07' AND DATE '2026-08-13' AND f.date > lw.d)
SELECT u.FuelSourceDescriptor, sum(u.RegCapMW) FROM dim_duid u JOIN ids ON ids.DUID = u.DUID
GROUP BY u.FuelSourceDescriptor HAVING sum(u.RegCapMW) IS NOT NULL
