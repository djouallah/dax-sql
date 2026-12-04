-- [Generation share] = DIVIDE(100 * [Generation MWh], [Generation MWh] over ALLSELECTED(dim_duid)):
-- no dim_duid filter, so the same value on both sides
WITH w AS (SELECT c.date FROM dim_calendar c WHERE c.date > (SELECT max(date) FROM fct_summary) - INTERVAL 7 DAY AND c.date <= (SELECT max(date) FROM fct_summary)),
last AS (SELECT max(date) AS d FROM fct_summary_daily),
dly AS (SELECT w.date, sum(x.output_mwh) AS v FROM w JOIN fct_summary_daily x ON x.date = w.date GROUP BY w.date),
fiv AS (SELECT w.date, sum(greatest(coalesce(s.mw, 0), 0))::DOUBLE / 12 AS v FROM w JOIN fct_summary s ON s.date = w.date
        WHERE s.date > (SELECT d FROM last) GROUP BY w.date),
g AS (SELECT w.date, CASE WHEN dly.v IS NULL AND fiv.v IS NULL THEN NULL ELSE coalesce(dly.v, 0) + coalesce(fiv.v, 0) END AS v
      FROM w LEFT JOIN dly ON dly.date = w.date LEFT JOIN fiv ON fiv.date = w.date)
SELECT date, 100 * v / v FROM g WHERE v IS NOT NULL AND v <> 0 ORDER BY date
