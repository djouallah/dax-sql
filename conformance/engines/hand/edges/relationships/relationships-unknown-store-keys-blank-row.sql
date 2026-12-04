-- per store (Store's blank row: the lines whose key Store lacks: XXX-99, "" and NULL, three
-- distinct raw keys); a store with no lines drops out
WITH k AS (SELECT StoreKey FROM Store UNION ALL SELECT NULL),
s AS (
  SELECT CASE WHEN StoreKey IN (SELECT StoreKey FROM Store) THEN StoreKey END AS u, StoreKey,
         Quantity, Quantity * "Unit Price" AS amt
  FROM Sales
)
SELECT k.StoreKey, COUNT(*), SUM(amt), SUM(Quantity),
  COUNT(DISTINCT s.StoreKey) + MAX(CASE WHEN s.StoreKey IS NULL THEN 1 ELSE 0 END)
FROM k JOIN s ON s.u IS NOT DISTINCT FROM k.StoreKey
GROUP BY k.StoreKey ORDER BY k.StoreKey NULLS FIRST
