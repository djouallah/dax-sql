-- Every store state x date year pair; revenue kept only where the pair's revenue is over 20000.
WITH r AS (
  SELECT s.s_state, d.d_year, sum(ss.ss_ext_sales_price) AS r
  FROM store_sales ss JOIN store s ON ss.ss_store_sk = s.s_store_sk JOIN date_dim d ON ss.ss_sold_date_sk = d.d_date_sk_1
  GROUP BY ALL HAVING sum(ss.ss_ext_sales_price) > 20000)
SELECT st.s_state, y.d_year, r.r
FROM (SELECT DISTINCT s_state FROM store) st CROSS JOIN (SELECT DISTINCT d_year FROM date_dim) y
LEFT JOIN r ON r.s_state IS NOT DISTINCT FROM st.s_state AND r.d_year = y.d_year
ORDER BY st.s_state, y.d_year
