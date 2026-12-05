-- every state x category: store's states plus the blank one when some sale's store key finds no store row (the ghost
-- member: store has no blank row, its relationships rely on referential integrity); item's categories plus its blank
-- row (Direct Lake: the promotion relationship does not rely on integrity). r where the group's revenue is over 3000
WITH g AS (
  SELECT s.s_state, i.i_category, SUM(ss.ss_ext_sales_price) AS r
  FROM store_sales ss LEFT JOIN store s ON s.s_store_sk = ss.ss_store_sk LEFT JOIN item i ON i.i_item_sk = ss.ss_item_sk
  GROUP BY ALL
), r AS (SELECT * FROM g WHERE r > 3000),
   st AS (SELECT s_state FROM store UNION SELECT s_state FROM g),
   ca AS (SELECT i_category FROM item UNION SELECT NULL)
SELECT st.s_state, ca.i_category, r.r
FROM st CROSS JOIN ca LEFT JOIN r ON r.s_state IS NOT DISTINCT FROM st.s_state AND r.i_category IS NOT DISTINCT FROM ca.i_category
ORDER BY st.s_state NULLS FIRST, ca.i_category NULLS FIRST
