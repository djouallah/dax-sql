WITH m AS (SELECT d.month FROM dim_month d WHERE d.month > (SELECT max(month) FROM dim_month) - INTERVAL 3 MONTH)
SELECT m.month, sum(h.mwh) FROM m JOIN fct_summary_hourly h ON h.month = m.month
GROUP BY m.month HAVING sum(h.mwh) IS NOT NULL ORDER BY m.month
