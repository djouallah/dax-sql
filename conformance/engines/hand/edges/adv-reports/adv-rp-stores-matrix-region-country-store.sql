-- per Region > Country > Store with subtotals: sales, margin over sales, lines; the sales of a blank
-- or unknown store key fall in the blank member at every level
WITH f AS (
  SELECT r.Region, c.Country, st.Store, s.Quantity * s."Unit Price" AS amt,
    s.Quantity * CAST(s."Unit Cost" AS DECIMAL(38, 4)) AS cost
  FROM Sales AS s
  LEFT JOIN Store AS st ON st.StoreKey = s.StoreKey
  LEFT JOIN Country AS c ON c.CountryKey = st.CountryKey
  LEFT JOIN Region AS r ON r.RegionKey = c.RegionKey
)
SELECT Region, Country, Store,
  grouping(Region) = 1 AS t0, grouping(Country) = 1 AS t1, grouping(Store) = 1 AS t2,
  SUM(amt) AS amt, CASE WHEN SUM(amt) <> 0 THEN (SUM(amt) - SUM(cost)) / SUM(amt) END AS mpct, COUNT(*) AS lines
FROM f
GROUP BY ROLLUP (Region, Country, Store)
ORDER BY t0 DESC, Region COLLATE en_us NULLS FIRST, t1 DESC, Country COLLATE en_us NULLS FIRST, t2 DESC, Store COLLATE en_us NULLS FIRST
