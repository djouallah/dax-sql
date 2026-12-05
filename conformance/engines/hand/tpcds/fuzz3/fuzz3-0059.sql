-- store sales know no ship mode: every ship mode type beside the smallest store quantity at price 40.25
-- (Direct Lake: VALUES of ship_mode holds no blank row; no ghost ship-mode group, since no aggregate here
-- reaches ship_mode)
WITH sm AS (
  SELECT DISTINCT sm_type FROM ship_mode
)
SELECT sm.sm_type, q.i_current_price, q.mn AS m0
FROM sm,
  (SELECT i.i_current_price, MIN(ss.ss_quantity) AS mn
   FROM store_sales ss JOIN item i ON i.i_item_sk = ss.ss_item_sk
   WHERE i.i_current_price = 40.25 GROUP BY ALL HAVING MIN(ss.ss_quantity) IS NOT NULL) q
