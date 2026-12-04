-- per dim_month days (blank for unmatched months); b sums each month reached once
WITH f AS (SELECT h.mwh, h.month, m.month AS mm, m.days FROM fct_summary_hourly h LEFT JOIN dim_month m ON m.month = h.month)
SELECT g.days, g.a, b.b
FROM (SELECT days, sum(mwh) AS a FROM f GROUP BY days) g
LEFT JOIN (SELECT days, sum(days) AS b FROM (SELECT DISTINCT mm, days FROM f WHERE mm IS NOT NULL) GROUP BY days) b
  ON b.days IS NOT DISTINCT FROM g.days
