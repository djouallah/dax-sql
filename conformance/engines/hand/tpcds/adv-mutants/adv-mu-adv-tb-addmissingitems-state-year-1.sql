-- every state x category (store has no blank row: all its relationships rely on referential integrity; item has one); r where the group's revenue is over 3000
WITH r AS (
  SELECT s.s_state, i.i_category, SUM(ss.ss_ext_sales_price) AS r
  FROM store_sales ss JOIN store s ON s.s_store_sk = ss.ss_store_sk JOIN item i ON i.i_item_sk = ss.ss_item_sk
  GROUP BY ALL HAVING SUM(ss.ss_ext_sales_price) > 3000
), st AS (SELECT DISTINCT s_state FROM store),
   ca AS (SELECT DISTINCT i_category FROM item UNION ALL SELECT NULL)
SELECT st.s_state, ca.i_category, r.r
FROM st CROSS JOIN ca LEFT JOIN r ON r.s_state IS NOT DISTINCT FROM st.s_state AND r.i_category IS NOT DISTINCT FROM ca.i_category
ORDER BY st.s_state NULLS FIRST, ca.i_category NULLS FIRST
