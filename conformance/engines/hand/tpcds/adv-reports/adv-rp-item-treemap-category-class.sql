-- Revenue by (category, class), largest first.
SELECT i_category, i_class, sum(ss_ext_sales_price) AS rev
FROM store_sales JOIN item ON ss_item_sk = i_item_sk
GROUP BY i_category, i_class
ORDER BY rev DESC NULLS LAST, lower(i_category) NULLS FIRST, lower(i_class) NULLS FIRST
