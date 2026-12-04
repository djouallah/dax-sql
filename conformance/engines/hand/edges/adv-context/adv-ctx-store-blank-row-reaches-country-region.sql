-- per Region and Country: the sales of store keys matching no store reach Store's, Country's and
-- Region's blank rows
WITH s AS (
  SELECT r.Region, c.Country, s.Quantity * s."Unit Price" AS amt
  FROM Sales s LEFT JOIN Store st ON st.StoreKey = s.StoreKey
  LEFT JOIN Country c ON c.CountryKey = st.CountryKey LEFT JOIN Region r ON r.RegionKey = c.RegionKey
)
SELECT Region, Country, SUM(amt), COUNT(*)
FROM s GROUP BY Region, Country
ORDER BY Region NULLS FIRST, Country NULLS FIRST
