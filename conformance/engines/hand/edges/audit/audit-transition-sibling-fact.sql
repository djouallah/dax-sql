-- A StoreVisit row's context transition filters its store (Store's blank row when the key matches no
-- store). Profiles: the profile of a matched store (the blank row reaches none). Sales: the store's
-- sales, the blank row's being those whose key matches no store.
WITH sk AS (SELECT StoreKey FROM Store),
v AS (SELECT CASE WHEN StoreKey IN (SELECT StoreKey FROM sk) THEN StoreKey END AS k FROM StoreVisit),
s AS (SELECT CASE WHEN StoreKey IN (SELECT StoreKey FROM sk) THEN StoreKey END AS k FROM Sales)
SELECT sum((SELECT count(*) FROM StoreProfile p WHERE p.StoreKey = v.k)),
       sum((SELECT count(*) FROM s WHERE s.k IS NOT DISTINCT FROM v.k))
FROM v
