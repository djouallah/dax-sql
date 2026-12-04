-- Flagship stores (StoreProfile filters Store one-to-one both ways): sales and distinct customer keys
-- per Store name and manager, a total
WITH f AS (
  SELECT st.Store, sp.Manager, s.CustomerKey, s.Quantity * s."Unit Price" AS amt
  FROM Sales AS s
  JOIN Store AS st ON st.StoreKey = s.StoreKey
  JOIN StoreProfile AS sp ON sp.StoreKey = st.StoreKey
  WHERE lower(sp.Format) = 'flagship'
)
SELECT Store, Manager, grouping(Store) = 1 AS t0, SUM(amt) AS amt,
  COUNT(DISTINCT coalesce(CAST(CustomerKey AS VARCHAR), '<blank>')) AS customers
FROM f GROUP BY GROUPING SETS ((Store, Manager), ())
HAVING COUNT(*) > 0
ORDER BY t0 DESC, Store COLLATE en_us NULLS FIRST, Manager COLLATE en_us NULLS FIRST
