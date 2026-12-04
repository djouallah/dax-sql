-- By StoreProfile[Manager] across the one-to-one, both-directions Store - StoreProfile: a manager
-- reaches the store of its profile's key, or no store when Store lacks that key; the blank manager (StoreProfile's blank row) reaches the stores
-- without a profile and Store's blank row. Lines, sales and target of the stores reached, their
-- keys, and the Store rows (not counting the blank row) and StoreProfile rows
WITH reach AS (  -- manager -> Store key reached (NULL: Store's blank row)
  SELECT p.Manager, st.StoreKey FROM StoreProfile AS p JOIN Store AS st ON st.StoreKey = p.StoreKey
  UNION ALL
  SELECT NULL, st.StoreKey FROM Store AS st WHERE st.StoreKey NOT IN (SELECT StoreKey FROM StoreProfile WHERE StoreKey IS NOT NULL)
  UNION ALL SELECT NULL, NULL
),
sf AS (
  SELECT CASE WHEN s.StoreKey IN (SELECT StoreKey FROM Store) THEN s.StoreKey END AS k,
    s.Quantity * s."Unit Price" AS amt
  FROM Sales AS s
),
tf AS (
  SELECT CASE WHEN t.StoreKey IN (SELECT StoreKey FROM Store) THEN t.StoreKey END AS k, t.Target
  FROM Target AS t
),
g AS (SELECT DISTINCT Manager FROM StoreProfile UNION SELECT NULL),
m AS (
  SELECT g.Manager,
    (SELECT NULLIF(COUNT(*), 0) FROM sf WHERE sf.k IN (SELECT StoreKey FROM reach r WHERE r.Manager IS NOT DISTINCT FROM g.Manager AND r.StoreKey IS NOT NULL)
       OR (sf.k IS NULL AND EXISTS (SELECT 1 FROM reach r WHERE r.Manager IS NOT DISTINCT FROM g.Manager AND r.StoreKey IS NULL))) AS lines,
    (SELECT SUM(amt) FROM sf WHERE sf.k IN (SELECT StoreKey FROM reach r WHERE r.Manager IS NOT DISTINCT FROM g.Manager AND r.StoreKey IS NOT NULL)
       OR (sf.k IS NULL AND EXISTS (SELECT 1 FROM reach r WHERE r.Manager IS NOT DISTINCT FROM g.Manager AND r.StoreKey IS NULL))) AS sales,
    (SELECT SUM(Target) FROM tf WHERE tf.k IN (SELECT StoreKey FROM reach r WHERE r.Manager IS NOT DISTINCT FROM g.Manager AND r.StoreKey IS NOT NULL)
       OR (tf.k IS NULL AND EXISTS (SELECT 1 FROM reach r WHERE r.Manager IS NOT DISTINCT FROM g.Manager AND r.StoreKey IS NULL))) AS target,
    (SELECT string_agg(COALESCE(StoreKey, ''), ', ' ORDER BY COALESCE(StoreKey, '') COLLATE en_us)
       FROM (SELECT DISTINCT StoreKey FROM reach r WHERE r.Manager IS NOT DISTINCT FROM g.Manager)) AS keys,
    (SELECT NULLIF(COUNT(DISTINCT StoreKey), 0) FROM reach r WHERE r.Manager IS NOT DISTINCT FROM g.Manager) AS store_rows,
    (SELECT NULLIF(COUNT(*), 0) FROM StoreProfile AS p WHERE p.Manager IS NOT DISTINCT FROM g.Manager) AS profile_rows
  FROM g
)
SELECT * FROM m
WHERE lines IS NOT NULL OR sales IS NOT NULL OR target IS NOT NULL OR keys IS NOT NULL
   OR store_rows IS NOT NULL OR profile_rows IS NOT NULL
ORDER BY Manager IS NOT NULL, Manager COLLATE en_us
