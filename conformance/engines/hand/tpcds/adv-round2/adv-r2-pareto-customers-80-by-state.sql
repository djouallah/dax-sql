-- Per store state and a total row: customers ranked by store revenue; a customer counts when the
-- revenue of the customers with revenue >= its own, less its own, is under 80% of the total.
WITH s AS (SELECT s_state, ss_customer_sk, ss_ext_sales_price AS p FROM store_sales JOIN store ON ss_store_sk = s_store_sk),
g AS (
  SELECT s_state, false AS total, ss_customer_sk, sum(p) AS r FROM s GROUP BY s_state, ss_customer_sk
  UNION ALL
  SELECT NULL, true, ss_customer_sk, sum(p) FROM s GROUP BY ss_customer_sk),
c AS (
  SELECT g.*, sum(r) OVER (PARTITION BY s_state, total) AS tot,
    sum(r) OVER (PARTITION BY s_state, total ORDER BY r DESC RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS cum
  FROM g)
SELECT s_state, total,
  nullif(count(*) FILTER (WHERE cum - r < 0.8 * tot), 0) AS pareto,
  nullif(count(DISTINCT ss_customer_sk), 0) AS customers
FROM c GROUP BY s_state, total
ORDER BY total, s_state
