-- SUMMARIZE(Target, Date[Month], Date[Year], m0): groups of Target by its related Date. Under the
-- group's rows of expanded Target: Sales rows whose (date, store) pair is one of the group's (blank
-- store row for an unmatched key). HASONEVALUE(Store[Store]) over the group's stores; Customer
-- cross-filtered by those Sales rows (both directions; its blank row not among them).
WITH t AS (
  SELECT d."Month" AS mo, d."Year" AS yr, d."Date" AS dk, st."StoreKey" AS sk, st."Store" AS store
  FROM Target t
  LEFT JOIN "Date" d ON d."Date" = t."Date"
  LEFT JOIN Store st ON st."StoreKey" = t."StoreKey"
),
s AS (
  SELECT d."Date" AS dk, st."StoreKey" AS sk, f."CustomerKey" AS ck, f."Quantity" AS qty
  FROM Sales f
  LEFT JOIN "Date" d ON d."Date" = f."Order Date"
  LEFT JOIN Store st ON st."StoreKey" = f."StoreKey"
),
g AS (SELECT mo, yr, count(DISTINCT coalesce(store, '<blank>')) AS nstore FROM t GROUP BY ALL),
gs AS (  -- the group's Sales rows
  SELECT DISTINCT g.mo, g.yr, s.ck, s.qty, s.dk, s.sk, s.rowid AS rid
  FROM g JOIN t ON t.mo IS NOT DISTINCT FROM g.mo AND t.yr IS NOT DISTINCT FROM g.yr
  JOIN (SELECT *, row_number() OVER () AS rowid FROM s) s ON s.dk IS NOT DISTINCT FROM t.dk AND s.sk IS NOT DISTINCT FROM t.sk
),
agg AS (
  SELECT gs.mo, gs.yr, min(gs.qty) AS minq,
    count(DISTINCT c."Segment") + max(CASE WHEN c."CustomerKey" IS NOT NULL AND c."Segment" IS NULL THEN 1 ELSE 0 END) AS nseg,
    count(c."CustomerKey") AS ncust
  FROM gs LEFT JOIN Customer c ON c."CustomerKey" = gs.ck
  GROUP BY ALL
)
SELECT g.mo, g.yr,
  CASE WHEN g.nstore = 1 AND a.ncust > 0 AND a.minq <> 0 THEN a.nseg::double / a.minq END AS m0
FROM g LEFT JOIN agg a ON a.mo IS NOT DISTINCT FROM g.mo AND a.yr IS NOT DISTINCT FROM g.yr
