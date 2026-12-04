-- Year > quarter with subtotals: customers whose first store purchase (min sold date key over all dates)
-- is at or after the period's first date key (new) or before it (returning), and the distinct customers.
WITH fp AS (SELECT ss_customer_sk, min(ss_sold_date_sk) AS first FROM store_sales GROUP BY ALL),
r AS (SELECT DISTINCT d_year, d_qoy, false AS t, false AS t1 FROM date_dim
      UNION ALL SELECT DISTINCT d_year, NULL, false, true FROM date_dim
      UNION ALL SELECT NULL, NULL, true, true),
lo AS (SELECT r.*, (SELECT min(d_date_sk_1) FROM date_dim d WHERE r.t OR (d.d_year = r.d_year AND (r.t1 OR d.d_qoy = r.d_qoy))) AS lo FROM r),
cu AS (SELECT DISTINCT lo.d_year, lo.d_qoy, lo.t, lo.t1, lo.lo, s.ss_customer_sk FROM lo JOIN store_sales s JOIN date_dim d ON s.ss_sold_date_sk = d.d_date_sk_1
       ON lo.t OR (d.d_year = lo.d_year AND (lo.t1 OR d.d_qoy = lo.d_qoy))),
x AS (SELECT cu.d_year, cu.d_qoy, cu.t, cu.t1,
        nullif(count(*) FILTER (WHERE fp.first >= cu.lo), 0) AS nw,
        nullif(count(*) FILTER (WHERE fp.first < cu.lo), 0) AS rt,
        nullif(count(*), 0) AS dc
      FROM cu JOIN fp USING (ss_customer_sk) GROUP BY ALL)
SELECT * FROM x WHERE coalesce(nw, rt, dc) IS NOT NULL
ORDER BY t DESC, d_year NULLS FIRST, t1 DESC, d_qoy NULLS FIRST
