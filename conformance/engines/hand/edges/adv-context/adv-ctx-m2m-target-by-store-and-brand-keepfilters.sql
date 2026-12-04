-- per Store[Store] (Store's blank row takes the target and sales rows whose key matches no store):
-- targets; the Contoso brand's targets there; sales over targets
WITH g AS (SELECT DISTINCT Store FROM Store UNION SELECT NULL),
t AS (
  SELECT st.Store, t.Brand, t.Target FROM Target t LEFT JOIN Store st ON st.StoreKey = t.StoreKey
),
s AS (
  SELECT st.Store, s.Quantity * s."Unit Price" AS amt FROM Sales s LEFT JOIN Store st ON st.StoreKey = s.StoreKey
),
m AS (
  SELECT g.Store,
    (SELECT SUM(Target) FROM t WHERE t.Store IS NOT DISTINCT FROM g.Store) AS tgt,
    (SELECT SUM(Target) FROM t WHERE t.Store IS NOT DISTINCT FROM g.Store
       AND t.Brand IN (SELECT Brand FROM Product WHERE Brand = 'Contoso')) AS contoso,
    (SELECT SUM(amt) FROM s WHERE s.Store IS NOT DISTINCT FROM g.Store) AS amt
  FROM g
)
SELECT Store, tgt, contoso, contoso, CASE WHEN COALESCE(tgt, 0) <> 0 THEN amt / tgt END AS vs
FROM m
WHERE tgt IS NOT NULL OR contoso IS NOT NULL OR (CASE WHEN COALESCE(tgt, 0) <> 0 THEN amt / tgt END) IS NOT NULL
ORDER BY Store NULLS FIRST
