-- One row per (brand, category) with sales: revenue, net profit, distinct customers.
SELECT i_brand, i_category, sum(ss_ext_sales_price), sum(ss_net_profit), count(DISTINCT ss_customer_sk)
FROM store_sales JOIN item ON ss_item_sk = i_item_sk
GROUP BY i_brand, i_category
ORDER BY lower(i_brand) NULLS FIRST, lower(i_category) NULLS FIRST
