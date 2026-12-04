-- SUMMARIZE('Target', 'Date'[Weekend], 'Date'[Month], "m0", MAX('Sales'[Discount]))
-- groups: Target rows by their related Date (blank row for an unmatched date).
-- m0 is evaluated under the group's rows of the expanded Target table (Target, Date, Store, ...):
-- Sales rows whose (order date, store) pair is one of the group's Target (date, store) pairs.
WITH t AS (
  SELECT d."Weekend" AS wk, d."Month" AS mo, d."Date" AS dt, st."StoreKey" AS sk
  FROM "Target" t
  LEFT JOIN "Date" d ON d."Date" = t."Date"
  LEFT JOIN "Store" st ON st."StoreKey" = t."StoreKey"
),
s AS (
  SELECT d."Date" AS dt, st."StoreKey" AS sk, s."Discount" AS disc
  FROM "Sales" s
  LEFT JOIN "Date" d ON d."Date" = s."Order Date"
  LEFT JOIN "Store" st ON st."StoreKey" = s."StoreKey"
),
g AS (SELECT DISTINCT wk, mo FROM t)
SELECT g.wk, g.mo,
  (SELECT max(s.disc) FROM s
   WHERE EXISTS (SELECT 1 FROM t
                 WHERE t.wk IS NOT DISTINCT FROM g.wk AND t.mo IS NOT DISTINCT FROM g.mo
                   AND t.dt IS NOT DISTINCT FROM s.dt AND t.sk IS NOT DISTINCT FROM s.sk)) AS m0
FROM g
