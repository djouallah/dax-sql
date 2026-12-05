-- By store state, with a total: the customers (each customer key, blank too) by store revenue,
-- largest first, ties by the key; the number whose running total before them is under 80% of the
-- group's revenue; and the distinct customers (blank counted, as DISTINCTCOUNT does).
WITH s AS (
  SELECT st.s_state, ss.ss_customer_sk AS k, ss.ss_ext_sales_price AS p
  FROM store_sales ss LEFT JOIN store st ON st.s_store_sk = ss.ss_store_sk),
grp AS (
  SELECT s_state, false AS total, k, sum(p) AS r FROM s GROUP BY s_state, k
  UNION ALL
  SELECT NULL, true, k, sum(p) FROM s GROUP BY k),
c AS (
  SELECT *,
    sum(r) OVER (PARTITION BY s_state, total ORDER BY r DESC NULLS LAST, k ASC NULLS FIRST ROWS UNBOUNDED PRECEDING) AS cum,
    sum(r) OVER (PARTITION BY s_state, total) AS tot
  FROM grp)
SELECT s_state, total,
  nullif(count(*) FILTER (WHERE coalesce(cum, 0) - coalesce(r, 0) < 0.8 * coalesce(tot, 0)), 0) AS pareto,
  count(*) AS customers
FROM c
GROUP BY s_state, total
ORDER BY total, s_state
