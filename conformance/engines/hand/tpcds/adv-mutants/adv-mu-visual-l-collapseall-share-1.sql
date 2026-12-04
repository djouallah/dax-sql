-- COLLAPSE: a store's parent is its state's subtotal, a state's the grand total, the grand total its own
WITH f AS (
  SELECT ss_store_sk, SUM(ss_ext_sales_price) AS rev FROM store_sales GROUP BY ss_store_sk
), v AS (
  SELECT s.s_state AS state, GROUPING(s.s_state) = 1 AS t1, s.s_store_name AS store, GROUPING(s.s_store_name) = 1 AS t2, SUM(f.rev) AS rev
  FROM f LEFT JOIN store s ON s.s_store_sk = f.ss_store_sk
  GROUP BY ROLLUP (s.s_state, s.s_store_name)
  HAVING SUM(f.rev) IS NOT NULL
)
SELECT v.rev / NULLIF(CASE WHEN NOT v.t2 THEN p.rev ELSE g.rev END, 0) AS calc, v.state, v.t1, v.store, v.t2, v.rev, FALSE AS densified
FROM v LEFT JOIN v p ON NOT p.t1 AND p.t2 AND p.state IS NOT DISTINCT FROM v.state
CROSS JOIN (SELECT rev FROM v WHERE t1) g
ORDER BY v.t1, v.state NULLS FIRST, v.t2, v.store NULLS FIRST
