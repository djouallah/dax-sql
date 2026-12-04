-- Target Amount per CountryKey, over targets whose store and its country exist
SELECT c.CountryKey, SUM(t.Target) AS v
FROM Target AS t JOIN Store AS b ON t.StoreKey = b.StoreKey JOIN Country AS c ON b.CountryKey = c.CountryKey
GROUP BY c.CountryKey
