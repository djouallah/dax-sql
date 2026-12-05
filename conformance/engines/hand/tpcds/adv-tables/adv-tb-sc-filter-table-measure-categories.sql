-- Categories with total store revenue over 20000 (the ghost category, store sales with no item row, among
-- them); per state (the ghost state too) the revenue and profit of those categories, profit divided by the
-- state's profit over all items.
WITH b AS (
  SELECT s.s_state, i.i_category, ss.ss_ext_sales_price, ss.ss_net_profit
  FROM store_sales ss LEFT JOIN store s ON ss.ss_store_sk = s.s_store_sk LEFT JOIN item i ON ss.ss_item_sk = i.i_item_sk),
cats AS (
  SELECT i_category FROM b GROUP BY ALL HAVING sum(ss_ext_sales_price) > 20000),
g AS (
  SELECT s_state,
    sum(ss_ext_sales_price) FILTER (WHERE EXISTS (SELECT 1 FROM cats c WHERE c.i_category IS NOT DISTINCT FROM b.i_category)) AS r,
    sum(ss_net_profit) FILTER (WHERE EXISTS (SELECT 1 FROM cats c WHERE c.i_category IS NOT DISTINCT FROM b.i_category)) AS np,
    sum(ss_net_profit) AS tp
  FROM b
  GROUP BY ALL),
o AS (SELECT s_state, r, CASE WHEN tp IS NULL OR tp = 0 THEN NULL ELSE coalesce(np, 0)::DOUBLE / tp::DOUBLE END AS p FROM g)
SELECT * FROM o WHERE r IS NOT NULL OR p IS NOT NULL
ORDER BY s_state NULLS FIRST
