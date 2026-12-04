-- Quarters of 2026: revenue and profit share across item categories (REMOVEFILTERS(item)), full and Electronics-only.
WITH f AS (
  SELECT d_qoy, i_category, ss_ext_sales_price AS rev, ss_net_profit AS np
  FROM store_sales JOIN date_dim ON ss_sold_date_sk = d_date_sk_1 JOIN item ON ss_item_sk = i_item_sk
  WHERE d_year = 2026),
q AS (SELECT DISTINCT d_qoy FROM date_dim WHERE d_year = 2026),
allp AS (SELECT d_qoy, sum(np) AS np FROM f GROUP BY d_qoy),
core AS (
  SELECT q.d_qoy, sum(f.rev) AS rev, CASE WHEN coalesce(any_value(a.np), 0) <> 0 THEN sum(f.np) / any_value(a.np) END AS pct
  FROM q LEFT JOIN f ON f.d_qoy = q.d_qoy LEFT JOIN allp a ON a.d_qoy = q.d_qoy GROUP BY q.d_qoy),
hl AS (
  SELECT q.d_qoy, sum(f.rev) AS rev, CASE WHEN coalesce(any_value(a.np), 0) <> 0 THEN sum(f.np) / any_value(a.np) END AS pct
  FROM q LEFT JOIN f ON f.d_qoy = q.d_qoy AND f.i_category = 'Electronics' LEFT JOIN allp a ON a.d_qoy = q.d_qoy GROUP BY q.d_qoy),
c AS (SELECT * FROM core WHERE rev IS NOT NULL OR pct IS NOT NULL),
h AS (SELECT * FROM hl WHERE rev IS NOT NULL OR pct IS NOT NULL)
SELECT c.d_qoy, c.rev, c.pct, h.rev, h.pct FROM c LEFT JOIN h ON h.d_qoy = c.d_qoy
ORDER BY c.d_qoy NULLS FIRST
