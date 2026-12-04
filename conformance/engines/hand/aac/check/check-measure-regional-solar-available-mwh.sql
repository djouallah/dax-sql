-- SUM(fct_region[solar_available]) / 12 per day
WITH w AS (SELECT c.date FROM dim_calendar c WHERE c.date > (SELECT max(date) FROM fct_summary) - INTERVAL 7 DAY AND c.date <= (SELECT max(date) FROM fct_summary))
-- currency / integer is currency: 4 decimals
SELECT w.date, round(sum(r.solar_available)::DOUBLE / 12, 4) FROM w JOIN fct_region r ON r.date = w.date
GROUP BY w.date HAVING sum(r.solar_available) IS NOT NULL ORDER BY w.date
