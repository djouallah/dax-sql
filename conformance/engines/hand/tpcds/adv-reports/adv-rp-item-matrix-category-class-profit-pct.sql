-- TN and TX stores: net profit by category > class with subtotals, and its share of all items' profit.
WITH f AS (
  SELECT i_category, i_class, ss_net_profit AS np
  FROM store_sales JOIN store ON ss_store_sk = s_store_sk JOIN item ON ss_item_sk = i_item_sk
  WHERE s_state IN ('TN', 'TX')),
tot AS (SELECT sum(np) AS np FROM f),
core AS (
  SELECT i_category, i_class, grouping(i_category) = 1 AS gt, grouping(i_class) = 1 AS dm1, sum(np) AS np
  FROM f GROUP BY ROLLUP (i_category, i_class))
SELECT i_category, i_class, gt, dm1, core.np, CASE WHEN coalesce(tot.np, 0) <> 0 THEN core.np / tot.np END
FROM core, tot
WHERE core.np IS NOT NULL
ORDER BY gt DESC, lower(i_category) NULLS FIRST, dm1 DESC, lower(i_class) NULLS FIRST
