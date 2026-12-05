-- Matrix category x year with totals both ways: store revenue and the net profit's share of all items'
-- net profit in the same column. Fact rows whose item or date key finds no row form that dimension's ghost member
-- (blank category or year).
WITH f AS (SELECT i_category AS cat, d_year, ss_ext_sales_price AS v, ss_net_profit AS np FROM store_sales
  LEFT JOIN item ON ss_item_sk = i_item_sk LEFT JOIN date_dim ON ss_sold_date_sk = d_date_sk_1),
rws AS (SELECT DISTINCT cat, false AS rt FROM (SELECT i_category AS cat FROM item UNION ALL SELECT cat FROM f) UNION ALL SELECT NULL, true),
cols AS (SELECT DISTINCT d_year, false AS ct FROM (SELECT d_year FROM date_dim UNION ALL SELECT d_year FROM f) UNION ALL SELECT NULL, true),
den AS (SELECT c.d_year, c.ct, sum(f.np) AS np FROM cols c JOIN f ON c.ct OR f.d_year IS NOT DISTINCT FROM c.d_year GROUP BY ALL),
cur AS (SELECT r.cat, r.rt, c.d_year, c.ct, sum(f.v) AS rev, sum(f.np) AS np FROM rws r CROSS JOIN cols c
        JOIN f ON (r.rt OR f.cat IS NOT DISTINCT FROM r.cat) AND (c.ct OR f.d_year IS NOT DISTINCT FROM c.d_year) GROUP BY ALL),
core AS (SELECT cur.cat, cur.rt, cur.d_year, cur.ct, cur.rev, cur.np / nullif(den.np, 0) AS pct FROM cur
         LEFT JOIN den ON den.d_year IS NOT DISTINCT FROM cur.d_year AND den.ct = cur.ct WHERE coalesce(cur.rev, cur.np / nullif(den.np, 0)) IS NOT NULL),
seci AS (SELECT d_year, ct, row_number() OVER (ORDER BY ct, d_year NULLS FIRST) - 1 AS ix FROM (SELECT DISTINCT d_year, ct FROM core))
SELECT d_year, ct FROM seci ORDER BY ct, d_year NULLS FIRST;
WITH f AS (SELECT i_category AS cat, d_year, ss_ext_sales_price AS v, ss_net_profit AS np FROM store_sales
  LEFT JOIN item ON ss_item_sk = i_item_sk LEFT JOIN date_dim ON ss_sold_date_sk = d_date_sk_1),
rws AS (SELECT DISTINCT cat, false AS rt FROM (SELECT i_category AS cat FROM item UNION ALL SELECT cat FROM f) UNION ALL SELECT NULL, true),
cols AS (SELECT DISTINCT d_year, false AS ct FROM (SELECT d_year FROM date_dim UNION ALL SELECT d_year FROM f) UNION ALL SELECT NULL, true),
den AS (SELECT c.d_year, c.ct, sum(f.np) AS np FROM cols c JOIN f ON c.ct OR f.d_year IS NOT DISTINCT FROM c.d_year GROUP BY ALL),
cur AS (SELECT r.cat, r.rt, c.d_year, c.ct, sum(f.v) AS rev, sum(f.np) AS np FROM rws r CROSS JOIN cols c
        JOIN f ON (r.rt OR f.cat IS NOT DISTINCT FROM r.cat) AND (c.ct OR f.d_year IS NOT DISTINCT FROM c.d_year) GROUP BY ALL),
core AS (SELECT cur.cat, cur.rt, cur.d_year, cur.ct, cur.rev, cur.np / nullif(den.np, 0) AS pct FROM cur
         LEFT JOIN den ON den.d_year IS NOT DISTINCT FROM cur.d_year AND den.ct = cur.ct WHERE coalesce(cur.rev, cur.np / nullif(den.np, 0)) IS NOT NULL),
seci AS (SELECT d_year, ct, row_number() OVER (ORDER BY ct, d_year NULLS FIRST) - 1 AS ix FROM (SELECT DISTINCT d_year, ct FROM core))
SELECT c.cat, c.rt, c.rev, c.pct, s.ix FROM core c JOIN seci s ON s.d_year IS NOT DISTINCT FROM c.d_year AND s.ct = c.ct
ORDER BY c.rt DESC, lower(c.cat) NULLS FIRST, s.ix
