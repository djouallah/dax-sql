-- by Store[Store] with a total, across the one-to-one both ways: Store's blank row stands for the
-- profile of no store; the profile's floors and count, the stores (the blank row not one), and all
-- the profiles
WITH pf AS (
  SELECT st.Store, p.Floors FROM StoreProfile p LEFT JOIN Store st ON st.StoreKey = p.StoreKey),
g AS (SELECT Store, false AS total FROM Store UNION ALL SELECT NULL, false UNION ALL SELECT NULL, true),
m AS (
  SELECT g.Store, g.total,
    (SELECT SUM(Floors) FROM pf WHERE g.total OR pf.Store IS NOT DISTINCT FROM g.Store) AS floors,
    (SELECT NULLIF(COUNT(*), 0) FROM pf WHERE g.total OR pf.Store IS NOT DISTINCT FROM g.Store) AS profiles,
    (SELECT NULLIF(COUNT(*), 0) FROM Store s WHERE g.total OR s.Store IS NOT DISTINCT FROM g.Store) AS stores,
    (SELECT COUNT(*) FROM StoreProfile) AS all_profiles
  FROM g)
SELECT * FROM m
ORDER BY total, Store COLLATE en_us NULLS FIRST
