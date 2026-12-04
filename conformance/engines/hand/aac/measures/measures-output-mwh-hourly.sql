SELECT month, hour, sum(mwh) FROM fct_summary_hourly GROUP BY ALL HAVING sum(mwh) IS NOT NULL
