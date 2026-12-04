-- per month: distinct store customers, the store count (no date filter reaches store), catalog profit of non-plum items
WITH ss AS (
  SELECT d.d_moy, COUNT(DISTINCT ss.ss_customer_sk) + MAX(CASE WHEN ss.ss_customer_sk IS NULL THEN 1 ELSE 0 END) AS cust
  FROM store_sales ss LEFT JOIN date_dim d ON d.d_date_sk_1 = ss.ss_sold_date_sk
  GROUP BY d.d_moy
), cs AS (
  SELECT d.d_moy, SUM(cs.cs_net_profit) AS profit
  FROM catalog_sales cs
  LEFT JOIN date_dim d ON d.d_date_sk_1 = cs.cs_sold_date_sk
  LEFT JOIN item i ON i.i_item_sk = cs.cs_item_sk
  WHERE COALESCE(i.i_color, '') <> 'plum'
  GROUP BY d.d_moy
), g AS (
  -- the months of the calendar (the store count is never blank: the dimension's values make the groups), and
  -- the ghost month (a sale with no or an unknown date) when its sales give a value; there the store
  -- count, of a table no date reaches, is blank
  SELECT DISTINCT d_moy FROM date_dim
  UNION SELECT NULL WHERE EXISTS (SELECT 1 FROM ss WHERE d_moy IS NULL) OR EXISTS (SELECT 1 FROM cs WHERE d_moy IS NULL)
)
SELECT g.d_moy, ROUND(ss.cust, 2), CASE WHEN g.d_moy IS NOT NULL THEN (SELECT COUNT(*) FROM store) END, cs.profit
FROM g LEFT JOIN ss ON ss.d_moy IS NOT DISTINCT FROM g.d_moy LEFT JOIN cs ON cs.d_moy IS NOT DISTINCT FROM g.d_moy
