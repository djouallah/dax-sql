-- [Revenue] per unit region, window 1-13 Aug: daily revenue up to fct_summary_daily's newest day,
-- the 5-minute MAX(mw, 0) * price after it / 12
WITH last AS (SELECT max(date) AS d FROM fct_summary_daily),
gu AS (SELECT DUID, revenue AS v FROM fct_summary_daily WHERE date BETWEEN DATE '2026-08-01' AND DATE '2026-08-13'
       UNION ALL
       SELECT DUID, (greatest(coalesce(mw, 0), 0) * coalesce(price, 0))::DOUBLE / 12 FROM fct_summary
       WHERE date > (SELECT d FROM last) AND date BETWEEN DATE '2026-08-01' AND DATE '2026-08-13')
SELECT d.Region, sum(gu.v) FROM gu JOIN dim_duid d ON d.DUID = gu.DUID GROUP BY ALL HAVING sum(gu.v) IS NOT NULL
