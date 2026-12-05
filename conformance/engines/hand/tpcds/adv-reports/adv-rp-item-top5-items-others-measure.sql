-- 2026: every brand (the item table's blank row's too) with its revenue, its rank over all brands,
-- its revenue when in the top 5 or else under Others; the total row sums each side.
-- The visual keeps its first 502 rows (TOPN 502 in the same order).
WITH r AS (
  SELECT i_brand, sum(ss_ext_sales_price) AS rev
  FROM store_sales JOIN item ON ss_item_sk = i_item_sk JOIN date_dim ON ss_sold_date_sk = d_date_sk_1
  WHERE d_year = 2026 GROUP BY i_brand),
b AS (SELECT DISTINCT i_brand FROM item UNION SELECT NULL),
br AS (SELECT b.i_brand, r.rev FROM b LEFT JOIN r ON r.i_brand IS NOT DISTINCT FROM b.i_brand),
rk AS (SELECT i_brand, rev, 1 + (SELECT count(*) FROM br x WHERE coalesce(x.rev, 0) > coalesce(br.rev, 0)) AS rnk FROM br),
tot AS (SELECT sum(rev) AS rev FROM r)
SELECT i_brand, false AS gt, rev, rnk, CASE WHEN rnk <= 5 THEN rev END, CASE WHEN rnk > 5 THEN rev END FROM rk
UNION ALL
SELECT NULL, true, tot.rev, 1 + (SELECT count(*) FROM br x WHERE coalesce(x.rev, 0) > coalesce(tot.rev, 0)),
  (SELECT sum(rev) FROM rk WHERE rnk <= 5), (SELECT sum(rev) FROM rk WHERE rnk > 5)
FROM tot
ORDER BY gt DESC, rev DESC NULLS LAST, lower(i_brand) NULLS FIRST
LIMIT 502
