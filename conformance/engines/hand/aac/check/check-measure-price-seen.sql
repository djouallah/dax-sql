WITH w AS (SELECT c.date FROM dim_calendar c WHERE c.date > (SELECT max(date) FROM fct_summary) - INTERVAL 7 DAY AND c.date <= (SELECT max(date) FROM fct_summary))
-- AVERAGE of a currency column is currency: 4 decimals
SELECT w.date, round(avg(s.price), 4) FROM w JOIN fct_summary s ON s.date = w.date
GROUP BY w.date HAVING avg(s.price) IS NOT NULL ORDER BY w.date
