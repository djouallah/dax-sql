SELECT s.Store, v.Visitors
FROM Store s LEFT JOIN StoreVisit v ON v.StoreKey = s.StoreKey
ORDER BY s.Store COLLATE en_us NULLS FIRST
