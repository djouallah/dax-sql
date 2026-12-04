-- Sales Amount per Country RegionKey, over sales whose store and its country exist
SELECT c.RegionKey, SUM(s.Quantity * s."Unit Price") AS v
FROM Sales AS s JOIN Store AS b ON s.StoreKey = b.StoreKey JOIN Country AS c ON b.CountryKey = c.CountryKey
GROUP BY c.RegionKey
