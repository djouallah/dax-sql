-- dim_calendar is filtered, no fct_summary column: [Generation MWh] reads the daily rows, plus the
-- 5-minute rows after the newest whole day (MAX over all of fct_summary_daily).
-- [Renewable share] = 100 * renewable MWh (0 when blank) / non-storage MWh; DIVIDE blank on 0 or blank.
-- dim_duid[Storage] = FALSE also keeps a blank dim_duid row (blank = FALSE): unmatched keys count.
WITH cal AS (SELECT date FROM dim_calendar WHERE date BETWEEN DATE '2026-07-28' AND DATE '2026-08-11'),
     c AS (SELECT d.date, d.DUID, d.output_mwh::DOUBLE AS v FROM fct_summary_daily d WHERE d.date IN (SELECT date FROM cal)
           UNION ALL
           SELECT s.date, s.DUID, greatest(s.mw, 0)::DOUBLE / 12 FROM fct_summary s
           WHERE s.date IN (SELECT date FROM cal) AND s.date > (SELECT max(date) FROM fct_summary_daily)),
     j AS (SELECT c.date, c.v, u.DUID AS ud, u.Region, u.Renewable, u.Storage
           FROM c LEFT JOIN dim_duid u ON u.DUID = c.DUID),
     f AS (SELECT * FROM j WHERE ud IN ('HPR1', 'BALDHWF1')),
     g AS (SELECT date, sum(v) FILTER (WHERE Renewable) AS ren, sum(v) FILTER (WHERE coalesce(Storage, false) = false) AS den FROM f GROUP BY date)
SELECT date, 100 * coalesce(ren, 0) / nullif(den, 0) AS share FROM g
WHERE nullif(den, 0) IS NOT NULL
ORDER BY date
