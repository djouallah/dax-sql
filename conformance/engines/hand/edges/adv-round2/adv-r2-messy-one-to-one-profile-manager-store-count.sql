-- by StoreProfile[Manager] (StoreProfile's blank row stands for the store without a profile, and
-- for Store's blank row: the facts of unknown store keys): the manager's stores through the
-- one-to-one both ways, their sales lines and visitors; the profile of no store reaches nothing
WITH sp AS (
  SELECT st.StoreKey, p.Manager FROM Store st LEFT JOIN StoreProfile p ON p.StoreKey = st.StoreKey),
x AS (SELECT sp.Manager FROM Sales f LEFT JOIN sp ON sp.StoreKey = f.StoreKey),
v AS (SELECT sp.Manager, Visitors FROM StoreVisit f LEFT JOIN sp ON sp.StoreKey = f.StoreKey),
g AS (SELECT Manager FROM StoreProfile UNION SELECT NULL),
m AS (
  SELECT g.Manager,
    (SELECT NULLIF(COUNT(*), 0) FROM sp WHERE sp.Manager IS NOT DISTINCT FROM g.Manager) AS stores,
    (SELECT NULLIF(COUNT(*), 0) FROM x WHERE x.Manager IS NOT DISTINCT FROM g.Manager) AS lines,
    (SELECT SUM(Visitors) FROM v WHERE v.Manager IS NOT DISTINCT FROM g.Manager) AS visitors
  FROM g)
SELECT * FROM m WHERE stores IS NOT NULL OR lines IS NOT NULL OR visitors IS NOT NULL
ORDER BY Manager COLLATE en_us NULLS FIRST
