WITH w AS (SELECT c.date FROM dim_calendar c WHERE c.date > (SELECT max(date) FROM fct_summary) - INTERVAL 7 DAY AND c.date <= (SELECT max(date) FROM fct_summary))
SELECT w.date, min(x.price) FROM w JOIN fct_region_daily x ON x.date = w.date
GROUP BY w.date HAVING min(x.price) IS NOT NULL ORDER BY w.date
