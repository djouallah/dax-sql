-- hourly rows whose month is in dim_month; each month reached counted once
SELECT intervals, sum(days) AS v FROM (
  SELECT DISTINCT h.intervals, m.month, m.days FROM fct_region_hourly h JOIN dim_month m ON m.month = h.month)
GROUP BY intervals
