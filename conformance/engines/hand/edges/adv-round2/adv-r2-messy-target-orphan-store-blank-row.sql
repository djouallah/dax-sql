-- by Store[StoreKey], with Store's blank row taking each fact's rows of store keys no store has:
-- target, sales and their ratio
WITH g AS (SELECT StoreKey FROM Store UNION ALL SELECT NULL),
t AS (SELECT st.StoreKey, f.Target FROM Target f LEFT JOIN Store st ON st.StoreKey = f.StoreKey),
s AS (SELECT st.StoreKey, f.Quantity * f."Unit Price" AS amt FROM Sales f LEFT JOIN Store st ON st.StoreKey = f.StoreKey),
m AS (
  SELECT g.StoreKey,
    (SELECT SUM(Target) FROM t WHERE t.StoreKey IS NOT DISTINCT FROM g.StoreKey) AS tgt,
    (SELECT SUM(amt) FROM s WHERE s.StoreKey IS NOT DISTINCT FROM g.StoreKey) AS sa
  FROM g)
SELECT StoreKey, tgt, sa, sa / NULLIF(tgt, 0) FROM m
WHERE tgt IS NOT NULL OR sa IS NOT NULL
ORDER BY StoreKey COLLATE en_us NULLS FIRST
