-- a year and quarter filter is the dates labelled so (one contiguous range; TPC-DS labels some quarters' next day with
-- them); last year's is that range a year back, its end the month's last day when the range ends on one (February)
WITH g AS (SELECT d_year, d_qoy, MIN(d_date) AS lo, MAX(d_date) AS hi FROM date_dim GROUP BY ALL),
s AS (SELECT d.d_date, d.d_year, d.d_qoy, SUM(cs.cs_quantity) AS qty
      FROM catalog_sales cs JOIN date_dim d ON d.d_date_sk_1 = cs.cs_sold_date_sk GROUP BY ALL),
r AS (
  SELECT g.d_year, g.d_qoy,
    (SELECT SUM(qty) FROM s WHERE s.d_year = g.d_year AND s.d_qoy = g.d_qoy) AS cur,
    (SELECT SUM(qty) FROM s WHERE s.d_date BETWEEN CAST(g.lo - INTERVAL 1 YEAR AS DATE)
       AND CASE WHEN g.hi = last_day(g.hi) THEN last_day(CAST(g.hi - INTERVAL 1 YEAR AS DATE)) ELSE CAST(g.hi - INTERVAL 1 YEAR AS DATE) END) AS ly
  FROM g
)
SELECT d_year, d_qoy, ly, (COALESCE(cur, 0) - ly) / ly AS yoy
FROM r WHERE ly IS NOT NULL
ORDER BY d_year, d_qoy
