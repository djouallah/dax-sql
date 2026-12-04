-- per StoreProfile[Manager]: the profile's store (both ways), its sales and visitors
WITH g AS (SELECT DISTINCT Manager FROM StoreProfile UNION SELECT NULL),
st AS (SELECT sp.Manager, st.StoreKey FROM Store st LEFT JOIN StoreProfile sp ON sp.StoreKey = st.StoreKey),
s AS (SELECT st.Manager, s.Quantity * s."Unit Price" AS amt FROM Sales s LEFT JOIN st ON st.StoreKey = s.StoreKey),
v AS (SELECT st.Manager, v.Visitors FROM StoreVisit v LEFT JOIN st ON st.StoreKey = v.StoreKey),
m AS (
  SELECT g.Manager,
    (SELECT SUM(amt) FROM s WHERE s.Manager IS NOT DISTINCT FROM g.Manager) AS amt,
    (SELECT NULLIF(COUNT(*), 0) FROM st WHERE st.Manager IS NOT DISTINCT FROM g.Manager) AS stores,
    (SELECT SUM(Visitors) FROM v WHERE v.Manager IS NOT DISTINCT FROM g.Manager) AS visitors
  FROM g
)
SELECT * FROM m WHERE amt IS NOT NULL OR stores IS NOT NULL OR visitors IS NOT NULL
ORDER BY Manager NULLS FIRST
