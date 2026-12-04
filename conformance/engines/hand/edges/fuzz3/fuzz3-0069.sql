-- SUMMARIZE(Target, Date[Month], m0, m1): groups of Target by its date's month.
-- m0: ISINSCOPE is false in SUMMARIZE, so [Margin] over the Sales rows whose (date, store) pair is
-- one of the group's Target rows' (blank store row for an unmatched key).
-- m1: PARALLELPERIOD(-4 quarters) on the date table's key replaces every Date filter: the whole
-- quarters from the group's first to last date, 4 quarters back; the group's stores still filter.
WITH t AS (
  SELECT d."Month" AS mo, d."Date" AS dk, st."StoreKey" AS sk
  FROM Target t
  LEFT JOIN "Date" d ON d."Date" = t."Date"
  LEFT JOIN Store st ON st."StoreKey" = t."StoreKey"
),
s AS (
  SELECT d."Date" AS dk, st."StoreKey" AS sk, f."Quantity" * f."Unit Price" AS amt,
         f."Quantity" * f."Unit Cost" AS cost, f."Unit Price" AS price
  FROM Sales f
  LEFT JOIN "Date" d ON d."Date" = f."Order Date"
  LEFT JOIN Store st ON st."StoreKey" = f."StoreKey"
),
g AS (
  SELECT mo,
    (date_trunc('quarter', min(dk)) - INTERVAL 12 MONTH)::date AS p0,
    (date_trunc('quarter', max(dk)) - INTERVAL 9 MONTH - INTERVAL 1 DAY)::date AS p1
  FROM t GROUP BY mo
)
SELECT g.mo,
  (SELECT sum(s.amt) - sum(s.cost) FROM s
   WHERE EXISTS (SELECT 1 FROM t WHERE t.mo IS NOT DISTINCT FROM g.mo AND t.dk IS NOT DISTINCT FROM s.dk AND t.sk IS NOT DISTINCT FROM s.sk)) AS m0,
  (SELECT max(s.price) FROM s
   WHERE s.dk BETWEEN g.p0 AND g.p1
     AND EXISTS (SELECT 1 FROM t WHERE t.mo IS NOT DISTINCT FROM g.mo AND t.sk IS NOT DISTINCT FROM s.sk)) AS m1
FROM g
