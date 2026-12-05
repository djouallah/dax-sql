-- Items priced 20 to 60: revenue and quantity by (brand, price), and the grand total.
-- The visual keeps its first 502 rows (TOPN 502 in the same order).
WITH f AS (
  SELECT i_brand, i_current_price, ss_ext_sales_price AS rev, ss_quantity AS q
  FROM store_sales JOIN item ON ss_item_sk = i_item_sk
  WHERE i_current_price >= 20 AND i_current_price <= 60),
core AS (
  SELECT i_brand, i_current_price, grouping(i_brand) = 1 AS gt, sum(rev) AS rev, sum(q) AS q
  FROM f GROUP BY GROUPING SETS ((i_brand, i_current_price), ()))
SELECT i_brand, i_current_price, gt, rev, q FROM core
WHERE rev IS NOT NULL OR q IS NOT NULL
ORDER BY gt DESC, i_current_price DESC NULLS LAST, lower(i_brand) NULLS FIRST
LIMIT 502
