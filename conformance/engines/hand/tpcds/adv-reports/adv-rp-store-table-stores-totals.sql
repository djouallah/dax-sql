-- Stores (name, manager) and the total: revenue, net profit, distinct customers (a blank customer counts), profit share of all items.
-- Sales whose store key finds no store are the ghost store (blank name and manager).
SELECT s_store_name, s_manager, grouping(s_store_name) = 1 AS gt, sum(ss_ext_sales_price) AS rev, sum(ss_net_profit) AS np,
       count(DISTINCT ss_customer_sk) + max(CASE WHEN ss_customer_sk IS NULL THEN 1 ELSE 0 END),
       CASE WHEN coalesce(sum(ss_net_profit), 0) <> 0 THEN sum(ss_net_profit) / sum(ss_net_profit) END
FROM store_sales LEFT JOIN store ON ss_store_sk = s_store_sk
GROUP BY GROUPING SETS ((s_store_name, s_manager), ())
ORDER BY gt DESC, rev DESC NULLS LAST, lower(s_store_name) NULLS FIRST, lower(s_manager) NULLS FIRST
