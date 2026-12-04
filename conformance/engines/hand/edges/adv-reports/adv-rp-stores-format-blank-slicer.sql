-- sales and lines per Store name of the stores of a blank Format (missing, or no profile at all, the
-- blank row of Store with the unknown store keys among them; StoreProfile filters Store one-to-one
-- both ways, Store filters Sales), a total
WITH f AS (
  SELECT st.Store, s.Quantity * s."Unit Price" AS amt
  FROM Sales AS s
  LEFT JOIN Store AS st ON st.StoreKey = s.StoreKey
  LEFT JOIN StoreProfile AS sp ON sp.StoreKey = st.StoreKey
  WHERE sp.Format IS NULL
)
SELECT Store, grouping(Store) = 1 AS t0, SUM(amt) AS amt, COUNT(*) AS lines
FROM f GROUP BY ROLLUP (Store)
HAVING COUNT(*) > 0
ORDER BY t0 DESC, Store COLLATE en_us NULLS FIRST
