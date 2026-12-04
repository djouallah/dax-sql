-- each dim_month month; Price at hour over its matched hourly rows
SELECT m.month, sum(m.days) AS a,
  (SELECT round(sum(h.price * h.intervals) / sum(h.intervals), 4) FROM fct_region_hourly h WHERE h.month = m.month) AS b
FROM dim_month m GROUP BY m.month
