-- per Store (and the blank row, which takes the visits and sales of keys no store has) and a
-- grand total: visitors, square meters, Sales Amount, and sales per square meter (blank on 0 m2, or with no sales)
WITH f AS (
  SELECT st.Store, sv.Visitors AS vis, NULL::BIGINT AS m2, NULL::DOUBLE AS amt
  FROM StoreVisit AS sv LEFT JOIN Store AS st ON st.StoreKey = sv.StoreKey
  UNION ALL
  SELECT Store, NULL, "Square Meters", NULL FROM Store
  UNION ALL
  SELECT st.Store, NULL, NULL, s.Quantity * s."Unit Price"
  FROM Sales AS s LEFT JOIN Store AS st ON st.StoreKey = s.StoreKey
), core AS (
  SELECT Store, grouping(Store) = 1 AS rt, SUM(vis) AS vis, SUM(m2) AS m2, SUM(amt) AS amt
  FROM f GROUP BY ROLLUP (Store)
)
SELECT Store, rt, vis, m2, amt, CASE WHEN m2 IS NULL OR m2 = 0 THEN NULL ELSE amt / m2 END
FROM core
WHERE vis IS NOT NULL OR m2 IS NOT NULL OR amt IS NOT NULL
ORDER BY rt DESC, amt DESC NULLS LAST, lower(Store) NULLS FIRST
