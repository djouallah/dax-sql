-- Year > quarter with subtotals: customers whose first store purchase (min sold date key over all dates)
-- is at or after the period's first date key (new) or before it (returning), and the distinct customers.
-- The blank customer key is one customer. Store rows whose date key finds no date row are the blank
-- year/quarter group (the ghost member): there the period's first date key is blank (DAX compares blank as 0).
WITH fp AS (SELECT ss_customer_sk, min(ss_sold_date_sk) AS first FROM store_sales GROUP BY ALL),
b AS (SELECT DISTINCT d_year, d_qoy, ss_customer_sk FROM store_sales LEFT JOIN date_dim ON ss_sold_date_sk = d_date_sk_1),
cu AS (SELECT d_year, d_qoy, false AS t, false AS t1, ss_customer_sk FROM b
       UNION SELECT d_year, NULL, false, true, ss_customer_sk FROM b
       UNION SELECT NULL, NULL, true, true, ss_customer_sk FROM b),
r AS (SELECT DISTINCT d_year, d_qoy, t, t1 FROM cu),
lo AS (SELECT r.*, (SELECT min(d_date_sk_1) FROM date_dim d WHERE r.t OR (d.d_year IS NOT DISTINCT FROM r.d_year AND (r.t1 OR d.d_qoy IS NOT DISTINCT FROM r.d_qoy))) AS lo FROM r),
x AS (SELECT cu.d_year, cu.d_qoy, cu.t, cu.t1,
        nullif(count(*) FILTER (WHERE coalesce(fp.first, 0) >= coalesce(lo.lo, 0)), 0) AS nw,
        nullif(count(*) FILTER (WHERE coalesce(fp.first, 0) < coalesce(lo.lo, 0)), 0) AS rt,
        nullif(count(*), 0) AS dc
      FROM cu JOIN lo ON cu.t = lo.t AND cu.t1 = lo.t1 AND cu.d_year IS NOT DISTINCT FROM lo.d_year AND cu.d_qoy IS NOT DISTINCT FROM lo.d_qoy
      JOIN fp ON fp.ss_customer_sk IS NOT DISTINCT FROM cu.ss_customer_sk GROUP BY ALL)
SELECT * FROM x WHERE coalesce(nw, rt, dc) IS NOT NULL
ORDER BY t DESC, d_year NULLS FIRST, t1 DESC, d_qoy NULLS FIRST
