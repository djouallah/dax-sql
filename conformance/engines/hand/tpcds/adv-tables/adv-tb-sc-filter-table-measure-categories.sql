-- Categories with total store revenue over 20000; per state the revenue and profit of those
-- categories, profit divided by the state's profit over all items.
WITH cats AS (
  SELECT i.i_category FROM store_sales ss JOIN item i ON ss.ss_item_sk = i.i_item_sk
  GROUP BY ALL HAVING sum(ss.ss_ext_sales_price) > 20000),
g AS (
  SELECT s.s_state,
    sum(ss.ss_ext_sales_price) FILTER (WHERE i.i_category IN (SELECT i_category FROM cats)) AS r,
    sum(ss.ss_net_profit) FILTER (WHERE i.i_category IN (SELECT i_category FROM cats)) AS np,
    sum(ss.ss_net_profit) AS tp
  FROM store_sales ss JOIN store s ON ss.ss_store_sk = s.s_store_sk JOIN item i ON ss.ss_item_sk = i.i_item_sk
  GROUP BY ALL),
o AS (SELECT s_state, r, CASE WHEN tp IS NULL OR tp = 0 THEN NULL ELSE coalesce(np, 0)::DOUBLE / tp::DOUBLE END AS p FROM g)
SELECT * FROM o WHERE r IS NOT NULL OR p IS NOT NULL
ORDER BY s_state
