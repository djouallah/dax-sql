-- Every store state x date year pair; revenue kept only where the pair's revenue is over 20000.
-- Sales whose store (date) key finds no store (date) are the ghost store (date): blank state (year), a
-- pair of its own where it has sales.
WITH g AS (
  SELECT s.s_state, d.d_year, sum(ss.ss_ext_sales_price) AS r
  FROM store_sales ss LEFT JOIN store s ON ss.ss_store_sk = s.s_store_sk LEFT JOIN date_dim d ON ss.ss_sold_date_sk = d.d_date_sk_1
  GROUP BY ALL),
r AS (SELECT * FROM g WHERE r > 20000)
SELECT st.s_state, y.d_year, r.r
FROM (SELECT DISTINCT s_state FROM store UNION SELECT s_state FROM g) st
CROSS JOIN (SELECT DISTINCT d_year FROM date_dim UNION SELECT d_year FROM g) y
LEFT JOIN r ON r.s_state IS NOT DISTINCT FROM st.s_state AND r.d_year IS NOT DISTINCT FROM y.d_year
ORDER BY st.s_state NULLS FIRST, y.d_year NULLS FIRST
