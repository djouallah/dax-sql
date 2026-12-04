-- Sales Amount and Lines per Region > Country > Store with a subtotal per country, per region and
-- a grand total; sales of a store key no store has fall in the blank row (blank store, country, region)
WITH f AS (
  SELECT r.Region, c.Country, st.Store, s.Quantity * s."Unit Price" AS amt
  FROM Sales AS s
  LEFT JOIN Store AS st ON st.StoreKey = s.StoreKey
  LEFT JOIN Country AS c ON c.CountryKey = st.CountryKey
  LEFT JOIN Region AS r ON r.RegionKey = c.RegionKey
)
SELECT Region, Country, Store,
  grouping(Region) = 1 AS t0, grouping(Country) = 1 AS t1, grouping(Store) = 1 AS t2,
  SUM(amt) AS amount, COUNT(*) AS lines
FROM f
GROUP BY ROLLUP (Region, Country, Store)
ORDER BY t0 DESC, Region IS NOT NULL, lower(Region), t1 DESC, Country IS NOT NULL, lower(Country), t2 DESC, Store IS NOT NULL, lower(Store)
