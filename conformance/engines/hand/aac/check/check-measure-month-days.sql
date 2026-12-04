-- [Month days] per month over the months after EDATE(newest month, -3)
WITH m AS (SELECT d.month FROM dim_month d WHERE d.month > (SELECT max(month) FROM dim_month) - INTERVAL 3 MONTH)
SELECT m.month, sum(d.days) FROM m JOIN dim_month d ON d.month = m.month
GROUP BY m.month HAVING sum(d.days) IS NOT NULL ORDER BY m.month
