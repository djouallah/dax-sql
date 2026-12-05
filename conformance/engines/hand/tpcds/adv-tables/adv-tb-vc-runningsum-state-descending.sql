-- States' store revenue plus a total row; running sum over the states in descending order,
-- the total row its own revenue; the calculated column first, the densify flag last (false).
WITH b AS (SELECT s.s_state, ss.ss_ext_sales_price AS v FROM store_sales ss LEFT JOIN store s ON ss.ss_store_sk = s.s_store_sk),
o AS (
  SELECT s_state, false AS t, sum(v) AS rev FROM b GROUP BY s_state
  UNION ALL SELECT NULL, true, sum(v) FROM b),
k AS (SELECT * FROM o WHERE rev IS NOT NULL)
SELECT
  CASE WHEN t THEN rev ELSE sum(rev) OVER (PARTITION BY t ORDER BY s_state DESC NULLS LAST ROWS UNBOUNDED PRECEDING) END AS calc,
  s_state, t, rev, false AS densified
FROM k ORDER BY t, s_state NULLS FIRST
