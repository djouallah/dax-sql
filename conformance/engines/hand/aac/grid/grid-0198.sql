SELECT time, count(DISTINCT date) AS v FROM fct_summary WHERE date = DATE '2026-07-28' GROUP BY time
