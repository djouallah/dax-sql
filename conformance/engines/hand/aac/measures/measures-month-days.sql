SELECT month, sum(days) FROM dim_month GROUP BY ALL HAVING sum(days) IS NOT NULL
