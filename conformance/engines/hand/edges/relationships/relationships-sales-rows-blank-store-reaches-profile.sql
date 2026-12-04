-- a filter of Sales rows is a filter of its expanded table, which holds Store and, through the
-- one-to-one, StoreProfile: a line's store's profile; a line of a key Store lacks has Store's
-- blank row and so StoreProfile's blank row (not the profile of a key Store lacks); COUNTROWS
-- leaves the blank row out
WITH pairs AS (  -- a store and its profile; Store's blank row reaches only StoreProfile's blank row
  SELECT p.StoreKey AS pk, st.StoreKey AS sk FROM Store st LEFT JOIN StoreProfile p ON p.StoreKey = st.StoreKey
  UNION ALL SELECT NULL, NULL
),
sl AS (SELECT s.*, CASE WHEN s.StoreKey IN (SELECT StoreKey FROM Store) THEN s.StoreKey END AS u FROM Sales s),
r AS (
  SELECT DISTINCT 'o9008' AS q, u FROM sl WHERE "Order Number" = 9008
  UNION SELECT 'o1', u FROM sl WHERE "Order Number" = 1
  UNION SELECT 'all', u FROM sl
),
pr AS (  -- the profiles each set of stores reaches (pk NULL: StoreProfile's blank row)
  SELECT DISTINCT r.q, pairs.pk FROM r JOIN pairs ON pairs.sk IS NOT DISTINCT FROM r.u
),
v AS (
  SELECT pr.q, SUM(p.Floors) AS floors, NULLIF(COUNT(pr.pk), 0) AS profiles
  FROM pr LEFT JOIN StoreProfile p ON p.StoreKey = pr.pk GROUP BY pr.q
)
SELECT
  (SELECT floors FROM v WHERE q = 'o9008'),
  (SELECT profiles FROM v WHERE q = 'o9008'),
  (SELECT floors FROM v WHERE q = 'o1'),
  -- a filter on Store's own column: Store's blank row lets through, by the relationship, the
  -- profiles of keys Store lacks (no store has a blank name)
  (SELECT SUM(p.Floors) FROM StoreProfile p
     WHERE p.StoreKey NOT IN (SELECT StoreKey FROM Store WHERE COALESCE(Store, '') <> '')
       AND NOT EXISTS (SELECT 1 FROM Store st WHERE st.StoreKey = p.StoreKey AND COALESCE(st.Store, '') <> '')),
  (SELECT floors FROM v WHERE q = 'all')
