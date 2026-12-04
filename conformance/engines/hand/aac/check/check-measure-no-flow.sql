-- [No flow]: blank flow drops the day; blank sums count as 0 in the comparison
WITH w AS (SELECT c.date FROM dim_calendar c WHERE c.date > (SELECT max(date) FROM fct_summary) - INTERVAL 7 DAY AND c.date <= (SELECT max(date) FROM fct_summary)),
f AS (SELECT w.date, sum(i.mw) AS flow, sum(i.export_limit) AS ex, sum(i.import_limit) AS im
      FROM w JOIN fct_interconnector i ON i.date = w.date GROUP BY w.date)
SELECT date, CASE WHEN abs(flow) < 1 AND coalesce(ex, 0) - coalesce(im, 0) < 5 THEN 1 ELSE 0 END
FROM f WHERE flow IS NOT NULL ORDER BY date
