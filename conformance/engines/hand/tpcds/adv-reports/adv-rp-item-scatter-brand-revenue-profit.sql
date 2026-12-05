-- One row per (brand, category) with sales: revenue, net profit, distinct customers (a blank customer key
-- counts as a value). Fact rows whose item key finds no item row form the ghost member (blank brand, category).
SELECT i_brand, i_category, sum(ss_ext_sales_price), sum(ss_net_profit), count(DISTINCT ss_customer_sk) + max(CASE WHEN ss_customer_sk IS NULL THEN 1 ELSE 0 END)
FROM store_sales LEFT JOIN item ON ss_item_sk = i_item_sk
GROUP BY i_brand, i_category
ORDER BY lower(i_brand) NULLS FIRST, lower(i_category) NULLS FIRST
