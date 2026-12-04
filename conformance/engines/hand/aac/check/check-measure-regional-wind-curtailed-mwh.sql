-- SUM(fct_region[wind_curtailed]) / 12 per day
WITH w AS (SELECT c.date FROM dim_calendar c WHERE c.date > (SELECT max(date) FROM fct_summary) - INTERVAL 7 DAY AND c.date <= (SELECT max(date) FROM fct_summary))
-- currency / integer is currency: 4 decimals
SELECT w.date, round(sum(r.wind_curtailed)::DOUBLE / 12, 4) FROM w JOIN fct_region r ON r.date = w.date
GROUP BY w.date HAVING sum(r.wind_curtailed) IS NOT NULL ORDER BY w.date
