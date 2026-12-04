-- b: the dim_month rows reached by the group's fct_summary_hourly rows, each once
WITH a AS (SELECT m.month, sum(f.mwh) AS a FROM fct_summary_hourly f LEFT JOIN dim_month m ON m.month = f.month GROUP BY m.month),
     b AS (SELECT month, sum(days) AS b FROM dim_month WHERE month IN (SELECT month FROM fct_summary_hourly) GROUP BY month)
SELECT a.month, a.a, b.b FROM a LEFT JOIN b ON b.month = a.month
