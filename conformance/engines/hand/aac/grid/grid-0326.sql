WITH b AS (SELECT f.month, sum(f.mwh) AS b FROM fct_summary_hourly f JOIN dim_month m ON m.month = f.month GROUP BY f.month)
SELECT m.month, sum(m.days) AS a, max(b.b) AS b FROM dim_month m LEFT JOIN b ON b.month = m.month GROUP BY m.month
