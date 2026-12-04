-- 100 * AVERAGEX(fct_region_daily, IF(price < 0, 1, 0)); a blank price compares as 0
WITH w AS (SELECT c.date FROM dim_calendar c WHERE c.date > (SELECT max(date) FROM fct_summary) - INTERVAL 7 DAY AND c.date <= (SELECT max(date) FROM fct_summary))
SELECT w.date, 100 * avg(CASE WHEN coalesce(x.price, 0) < 0 THEN 1 ELSE 0 END)
FROM w JOIN fct_region_daily x ON x.date = w.date GROUP BY w.date ORDER BY w.date
