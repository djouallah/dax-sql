-- the blank store row's name is not 'Tōkyō Ginza', so its sales stay
SELECT t."Square Meters", COUNT(DISTINCT COALESCE(CAST(s.CustomerKey AS VARCHAR), '<blank>')) AS v
FROM Sales AS s LEFT JOIN Store AS t ON s.StoreKey = t.StoreKey
WHERE t.Store IS NULL OR lower(t.Store) <> lower('Tōkyō Ginza')
GROUP BY t."Square Meters"
