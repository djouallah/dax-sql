-- Every category but Books and Music: revenue and profit share of all items, and the total.
WITH a AS (SELECT i_category, ss_ext_sales_price AS rev, ss_net_profit AS np FROM store_sales JOIN item ON ss_item_sk = i_item_sk),
tot AS (SELECT sum(np) AS np FROM a),
core AS (
  SELECT i_category, grouping(i_category) = 1 AS gt, sum(rev) AS rev, sum(np) AS np
  FROM a WHERE i_category IS NULL OR i_category NOT IN ('Books', 'Music')
  GROUP BY ROLLUP (i_category))
SELECT i_category, gt, rev, CASE WHEN coalesce(tot.np, 0) <> 0 THEN core.np / tot.np END
FROM core, tot
WHERE rev IS NOT NULL OR core.np IS NOT NULL
ORDER BY gt DESC, lower(i_category) NULLS FIRST
