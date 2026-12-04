-- GA stores in 2025-2026: revenue by category and its profit share of all items.
WITH f AS (
  SELECT i_category, ss_ext_sales_price AS rev, ss_net_profit AS np
  FROM store_sales JOIN store ON ss_store_sk = s_store_sk JOIN item ON ss_item_sk = i_item_sk
  JOIN date_dim ON ss_sold_date_sk = d_date_sk_1
  WHERE s_state = 'GA' AND d_year IN (2025, 2026)),
tot AS (SELECT sum(np) AS np FROM f),
core AS (SELECT i_category, sum(rev) AS rev, sum(np) AS np FROM f GROUP BY i_category)
SELECT i_category, rev, CASE WHEN coalesce(tot.np, 0) <> 0 THEN core.np / tot.np END
FROM core, tot
WHERE rev IS NOT NULL OR core.np IS NOT NULL
ORDER BY rev DESC NULLS LAST, lower(i_category) NULLS FIRST
