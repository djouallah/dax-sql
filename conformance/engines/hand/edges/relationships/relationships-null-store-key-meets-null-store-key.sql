-- each Sales line of orders 1, 9008 and 9009 filters StoreVisit through Store: a key Store lacks
-- (NULL, "", XXX-99) reaches Store's blank row, which holds the visits whose key Store lacks
WITH sv AS (
  SELECT CASE WHEN v.StoreKey IN (SELECT StoreKey FROM Store) THEN v.StoreKey END AS u, v.Visitors FROM StoreVisit v
),
g AS (
  SELECT DISTINCT "Order Number" AS o, "Line Number" AS l,
         CASE WHEN StoreKey IN (SELECT StoreKey FROM Store) THEN StoreKey END AS u
  FROM Sales WHERE "Order Number" IN (1, 9008, 9009)
)
SELECT o, l,
  (SELECT SUM(Visitors) FROM sv WHERE sv.u IS NOT DISTINCT FROM g.u),
  (SELECT NULLIF(COUNT(*), 0) FROM sv WHERE sv.u IS NOT DISTINCT FROM g.u)
FROM g ORDER BY o, l
