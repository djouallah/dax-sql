-- Categories and the total: store/catalog revenue and net profit, catalog share = C / (C + S).
-- Fact rows whose item key finds no item row form the blank-category group (the ghost member).
WITH f AS (
  SELECT i_category AS k, ss_ext_sales_price AS sr, ss_net_profit AS sp, NULL::DOUBLE AS cr, NULL::DOUBLE AS cp FROM store_sales LEFT JOIN item ON ss_item_sk = i_item_sk
  UNION ALL SELECT i_category, NULL, NULL, cs_ext_sales_price, cs_net_profit FROM catalog_sales LEFT JOIN item ON cs_item_sk = i_item_sk),
r AS (SELECT DISTINCT k, false AS t FROM f UNION ALL SELECT NULL, true),
x AS (SELECT r.k, r.t, sum(sr) AS sr, sum(cr) AS cr, sum(sp) AS sp, sum(cp) AS cp FROM r JOIN f ON r.t OR f.k IS NOT DISTINCT FROM r.k GROUP BY ALL),
y AS (SELECT *, cr / nullif(coalesce(cr, 0) + coalesce(sr, 0), 0) AS share FROM x)
SELECT k, t, sr, cr, sp, cp, share FROM y WHERE coalesce(sr, cr, sp, cp, share) IS NOT NULL
ORDER BY t DESC, lower(k) NULLS FIRST
