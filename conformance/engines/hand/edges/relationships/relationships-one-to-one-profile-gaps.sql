-- the one-to-one StoreProfile <-> Store (both ways): a profile row reaches its store; a profile of
-- a key Store lacks (BER-01) reaches none; StoreProfile's blank row reaches the stores no profile
-- has and Store's blank row (the sales of keys Store lacks). COUNTROWS leaves the blank rows out.
WITH st AS (  -- each store (and Store's blank row) with the profile key that reaches it (NULL: the blank row)
  SELECT st.StoreKey, p.StoreKey AS pk FROM Store st LEFT JOIN StoreProfile p ON p.StoreKey = st.StoreKey
  UNION ALL SELECT NULL, NULL
),
g AS (SELECT StoreKey, Manager, 1 AS profiles FROM StoreProfile UNION ALL SELECT NULL, NULL, NULL),
s AS (SELECT CASE WHEN s.StoreKey IN (SELECT StoreKey FROM Store) THEN s.StoreKey END AS u,
             s.Quantity * s."Unit Price" AS amt FROM Sales s)
SELECT g.StoreKey, g.Manager, g.profiles,
  (SELECT NULLIF(COUNT(st.StoreKey), 0) FROM st WHERE st.pk IS NOT DISTINCT FROM g.StoreKey),
  (SELECT NULLIF(COUNT(*), 0) FROM s JOIN st ON st.StoreKey IS NOT DISTINCT FROM s.u WHERE st.pk IS NOT DISTINCT FROM g.StoreKey),
  (SELECT SUM(amt) FROM s JOIN st ON st.StoreKey IS NOT DISTINCT FROM s.u WHERE st.pk IS NOT DISTINCT FROM g.StoreKey)
FROM g ORDER BY g.StoreKey NULLS FIRST, g.Manager NULLS FIRST
