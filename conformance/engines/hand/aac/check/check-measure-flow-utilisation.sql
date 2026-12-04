-- [Flow utilisation] per day of the newest week of fct_summary: blank flow drops the day
WITH w AS (SELECT c.date FROM dim_calendar c WHERE c.date > (SELECT max(date) FROM fct_summary) - INTERVAL 7 DAY AND c.date <= (SELECT max(date) FROM fct_summary)),
f AS (SELECT w.date, sum(i.mw) AS flow, sum(i.export_limit) AS ex, sum(i.import_limit) AS im
      FROM w JOIN fct_interconnector i ON i.date = w.date GROUP BY w.date),
l AS (SELECT date, flow, CASE WHEN flow >= 0 THEN ex ELSE -im END AS lim FROM f)
SELECT date, CASE WHEN coalesce(lim, 0) > 0 THEN 100 * abs(flow)::DOUBLE / lim ELSE 0 END
FROM l WHERE flow IS NOT NULL ORDER BY date
