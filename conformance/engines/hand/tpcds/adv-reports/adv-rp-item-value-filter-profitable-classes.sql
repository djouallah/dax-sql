-- 2025: classes with positive net profit, their profit and revenue, and the total over those classes.
WITH f AS (
  SELECT i_class, ss_net_profit AS np, ss_ext_sales_price AS rev
  FROM store_sales JOIN item ON ss_item_sk = i_item_sk JOIN date_dim ON ss_sold_date_sk = d_date_sk_1
  WHERE d_year = 2025),
keep AS (SELECT i_class FROM f GROUP BY i_class HAVING sum(np) > 0),
core AS (
  SELECT i_class, grouping(i_class) = 1 AS gt, sum(np) AS np, sum(rev) AS rev
  FROM f WHERE i_class IN (SELECT i_class FROM keep) GROUP BY ROLLUP (i_class))
SELECT i_class, gt, np, rev FROM core
WHERE np IS NOT NULL OR rev IS NOT NULL
ORDER BY gt DESC, lower(i_class) NULLS FIRST
