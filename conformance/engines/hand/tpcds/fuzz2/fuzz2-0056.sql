-- ship_mode does not filter store_sales: every type gets the total (no ghost group: store_sales
-- does not reach ship_mode)
WITH t AS (SELECT SUM(ss_quantity) AS q FROM store_sales),
sm AS (
  SELECT DISTINCT sm_type FROM ship_mode
)
SELECT sm.sm_type, t.q FROM sm, t WHERE t.q IS NOT NULL
QUALIFY RANK() OVER (ORDER BY t.q) <= 4
