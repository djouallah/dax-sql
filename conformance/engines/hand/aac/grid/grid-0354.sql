-- per hour: the dim_month rows reached by its fct_summary_hourly rows, each once
WITH h AS (SELECT DISTINCT hour, month FROM fct_summary_hourly)
SELECT h.hour, sum(m.days) AS v FROM h LEFT JOIN dim_month m ON m.month = h.month GROUP BY h.hour
