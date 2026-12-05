-- Market managers: average tax percentage and count of their stores, store revenue, and the total.
-- AVERAGE of a decimal (fixed 4-digit) column is itself a fixed decimal: 4 digits.
-- Fact rows whose store key finds no store row form the ghost member (blank manager): revenue only,
-- since the store-column aggregates have no store row there.
WITH a AS (
  SELECT s_market_manager, grouping(s_market_manager) = 1 AS gt, round(avg(s_tax_percentage), 4) AS tax,
         nullif(count(s_store_name), 0) AS n
  FROM store GROUP BY ROLLUP (s_market_manager)),
r AS (
  SELECT s_market_manager, grouping(s_market_manager) = 1 AS gt, sum(ss_ext_sales_price) AS rev
  FROM store_sales LEFT JOIN store ON ss_store_sk = s_store_sk GROUP BY ROLLUP (s_market_manager))
SELECT coalesce(a.s_market_manager, r.s_market_manager) AS s_market_manager, coalesce(a.gt, r.gt) AS gt, a.tax, a.n, r.rev
FROM a FULL JOIN r ON r.gt = a.gt AND r.s_market_manager IS NOT DISTINCT FROM a.s_market_manager
WHERE a.tax IS NOT NULL OR a.n IS NOT NULL OR r.rev IS NOT NULL
ORDER BY 2 DESC, lower(coalesce(a.s_market_manager, r.s_market_manager)) NULLS FIRST
