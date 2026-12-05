-- Manufacturers: average current price and wholesale cost of their items, store revenue, and the total.
-- AVERAGE of a decimal (fixed 4-digit) column is itself a fixed decimal: 4 digits, a half rounded away from zero.
-- The visual keeps its first 502 rows (TOPN 502 in the same order).
WITH a AS (
  SELECT i_manufact, grouping(i_manufact) = 1 AS gt, round(avg(i_current_price)::DECIMAL(38, 6), 4) AS ap, round(avg(i_wholesale_cost)::DECIMAL(38, 6), 4) AS aw
  FROM item GROUP BY ROLLUP (i_manufact)),
r AS (
  SELECT i_manufact, grouping(i_manufact) = 1 AS gt, sum(ss_ext_sales_price) AS rev
  FROM store_sales JOIN item ON ss_item_sk = i_item_sk GROUP BY ROLLUP (i_manufact))
SELECT a.i_manufact, a.gt, a.ap, a.aw, r.rev
FROM a LEFT JOIN r ON r.gt = a.gt AND r.i_manufact IS NOT DISTINCT FROM a.i_manufact
WHERE a.ap IS NOT NULL OR a.aw IS NOT NULL OR r.rev IS NOT NULL
ORDER BY a.gt DESC, a.ap DESC NULLS LAST, lower(a.i_manufact) NULLS FIRST
LIMIT 502
