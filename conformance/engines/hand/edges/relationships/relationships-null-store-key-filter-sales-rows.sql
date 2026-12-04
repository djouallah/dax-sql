-- a filter of Sales rows reaches Store through the expanded table (Store's blank row for a key
-- Store lacks: NULL, "", XXX-99), and Store filters StoreVisit: the blank row holds the visits
-- whose key Store lacks
WITH sv AS (
  SELECT CASE WHEN v.StoreKey IN (SELECT StoreKey FROM Store) THEN v.StoreKey END AS u, v.Visitors FROM StoreVisit v
),
sl AS (
  SELECT s.*, CASE WHEN s.StoreKey IN (SELECT StoreKey FROM Store) THEN s.StoreKey END AS u FROM Sales s
),
reach AS (  -- visitors under the set of stores the given lines reach
  SELECT 'null' AS q, u FROM sl WHERE StoreKey IS NULL
  UNION SELECT 'empty', u FROM sl WHERE StoreKey = ''
  UNION SELECT 'orphan', u FROM sl WHERE StoreKey = 'XXX-99'
  UNION SELECT 'sfo', u FROM sl WHERE StoreKey = 'SFO-01'
  UNION SELECT 'blank', u FROM (SELECT StoreKey AS u, Store FROM Store UNION ALL SELECT NULL, NULL) st WHERE COALESCE(Store, '') = ''
),
v AS (SELECT r.q, SUM(sv.Visitors) AS n FROM reach r JOIN sv ON sv.u IS NOT DISTINCT FROM r.u GROUP BY r.q)
SELECT
  (SELECT n FROM v WHERE q = 'null'),
  (SELECT n FROM v WHERE q = 'empty'),
  (SELECT n FROM v WHERE q = 'orphan'),
  (SELECT n FROM v WHERE q = 'sfo'),
  (SELECT n FROM v WHERE q = 'blank'),
  (SELECT SUM(Visitors) FROM StoreVisit)
