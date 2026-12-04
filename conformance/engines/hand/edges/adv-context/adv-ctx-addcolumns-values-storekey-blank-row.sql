-- VALUES(Store[StoreKey]) with Store's blank row (NULL); the blank row takes the sales whose key
-- matches no store
WITH k AS (SELECT StoreKey FROM Store UNION ALL SELECT NULL),
s AS (
  SELECT CASE WHEN s.StoreKey IN (SELECT StoreKey FROM Store) THEN s.StoreKey END AS k,
         s.Quantity * s."Unit Price" AS amt
  FROM Sales s
)
SELECT k.StoreKey, SUM(s.amt), NULLIF(COUNT(s.amt), 0)
FROM k LEFT JOIN s ON s.k IS NOT DISTINCT FROM k.StoreKey
GROUP BY k.StoreKey
ORDER BY k.StoreKey NULLS FIRST
