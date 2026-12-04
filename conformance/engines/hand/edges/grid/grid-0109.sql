-- StoreKey IN {"SYD-01", "NYC-01"} (case-insensitive) and Target IN {2819.9624, 2030.7044}
SELECT t.StoreKey, SUM(t.Target) AS v
FROM Target AS t
WHERE lower(t.StoreKey) IN ('syd-01', 'nyc-01') AND t.Target IN (2819.9624, 2030.7044)
GROUP BY t.StoreKey
