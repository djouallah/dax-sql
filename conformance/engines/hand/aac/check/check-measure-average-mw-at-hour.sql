-- [Average MW at hour] = SUM(fct_summary_hourly[mwh]) / SUM(dim_month[days]) per month, over the
-- months after EDATE(newest month, -3).
WITH nw AS (SELECT max(month)::DATE AS newest FROM dim_month),
h AS (SELECT month::DATE AS mo, sum(mwh) AS mwh FROM fct_summary_hourly GROUP BY 1),
mo AS (SELECT month::DATE AS mo, sum(days) AS days FROM dim_month GROUP BY 1)
SELECT mo.mo, CASE WHEN mo.days IS NULL OR mo.days = 0 THEN NULL ELSE (h.mwh / mo.days)::DECIMAL(18,4) END AS v
FROM mo LEFT JOIN h USING (mo), nw
WHERE mo.mo > (nw.newest - INTERVAL 3 MONTH)::DATE AND h.mwh IS NOT NULL
ORDER BY mo.mo
