-- the keys as text (a blank key becomes ""), joined on equal text
WITH v AS (SELECT coalesce(StoreKey, '') AS k, Visitors AS v FROM StoreVisit),
s AS (SELECT coalesce(StoreKey, '') AS k, Store AS s FROM Store)
SELECT v.k, v.v, s.s FROM v LEFT JOIN s ON s.k = v.k
ORDER BY v.v
