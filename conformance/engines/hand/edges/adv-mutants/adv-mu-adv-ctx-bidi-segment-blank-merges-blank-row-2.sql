-- per segment (Customer's blank row merged into the stored blank) and store (Store's blank row for
-- unmatched keys): sales, and the customers of the segment the store's sales reach (both ways)
WITH gs AS (SELECT DISTINCT Segment FROM Customer UNION SELECT NULL),
gt AS (SELECT DISTINCT Store FROM Store UNION SELECT NULL),
s AS (
  SELECT k.Segment, st.Store, s.CustomerKey, s.Quantity * s."Unit Price" AS amt
  FROM Sales s
  LEFT JOIN Customer k ON k.CustomerKey = s.CustomerKey
  LEFT JOIN Store st ON st.StoreKey = s.StoreKey
),
m AS (
  SELECT gs.Segment, gt.Store,
    (SELECT SUM(amt) FROM s WHERE s.Segment IS NOT DISTINCT FROM gs.Segment AND s.Store IS NOT DISTINCT FROM gt.Store) AS amt,
    (SELECT NULLIF(COUNT(*), 0) FROM Customer k WHERE k.Segment IS NOT DISTINCT FROM gs.Segment AND k.CustomerKey IN
       (SELECT CustomerKey FROM s WHERE s.Store IS NOT DISTINCT FROM gt.Store)) AS n
  FROM gs, gt
)
SELECT * FROM m WHERE amt IS NOT NULL OR n IS NOT NULL
ORDER BY Segment NULLS FIRST, Store NULLS FIRST
