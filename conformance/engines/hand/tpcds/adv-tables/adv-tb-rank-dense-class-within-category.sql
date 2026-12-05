-- Category x class store revenue (non-blank), dense rank of revenue descending within the category.
WITH t AS (
  SELECT i.i_category, i.i_class, sum(ss.ss_ext_sales_price) AS r
  FROM store_sales ss LEFT JOIN item i ON ss.ss_item_sk = i.i_item_sk GROUP BY ALL)
SELECT i_category, i_class, r, dense_rank() OVER (PARTITION BY i_category ORDER BY r DESC) AS rk
FROM t WHERE r IS NOT NULL
ORDER BY i_category NULLS FIRST, rk, i_class NULLS FIRST
