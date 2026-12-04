SELECT s.Store, p.Manager, p.Floors
FROM Store s JOIN StoreProfile p ON p.StoreKey = s.StoreKey
ORDER BY s.Store COLLATE en_us NULLS FIRST
