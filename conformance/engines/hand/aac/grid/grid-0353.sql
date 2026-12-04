WITH a AS (SELECT days, sum(days) AS a FROM dim_month GROUP BY days),
     b AS (SELECT m.days, sum(f.mwh) AS b FROM fct_summary_hourly f JOIN dim_month m ON m.month = f.month GROUP BY m.days)
SELECT a.days, a.a, b.b FROM a LEFT JOIN b ON b.days = a.days
