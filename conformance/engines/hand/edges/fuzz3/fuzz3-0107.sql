-- segment x store (each with its blank row; m1 never blank, so every pair): m0 the average quantity
-- less the smallest discount, m1 0 without sales else the distinct quarters of Date (nothing filters
-- it), m2 the sales against the store's targets (a segment reaches no target)
WITH segs AS (SELECT DISTINCT Segment FROM Customer UNION SELECT NULL),
stores AS (SELECT DISTINCT Store FROM Store UNION SELECT NULL),
s AS (
  SELECT c.Segment, st.Store, s.Quantity, s.Discount, s.Quantity * s."Unit Price" AS amt
  FROM Sales s LEFT JOIN Customer c ON c.CustomerKey = s.CustomerKey LEFT JOIN Store st ON st.StoreKey = s.StoreKey
),
t AS (SELECT st.Store, t.Target FROM Target t LEFT JOIN Store st ON st.StoreKey = t.StoreKey),
dq AS (SELECT COUNT(DISTINCT Quarter) + MAX(CASE WHEN Quarter IS NULL THEN 1 ELSE 0 END) AS n FROM "Date"),  -- not the blank row
m AS (
  SELECT g.Segment, a.Store,
    (SELECT AVG(Quantity) - MIN(Discount) FROM s WHERE s.Segment IS NOT DISTINCT FROM g.Segment AND s.Store IS NOT DISTINCT FROM a.Store) AS m0,
    CASE WHEN (SELECT MIN(Quantity) FROM s WHERE s.Segment IS NOT DISTINCT FROM g.Segment AND s.Store IS NOT DISTINCT FROM a.Store) IS NULL
         THEN 0 ELSE (SELECT n FROM dq) END AS m1,
    (SELECT SUM(amt) FROM s WHERE s.Segment IS NOT DISTINCT FROM g.Segment AND s.Store IS NOT DISTINCT FROM a.Store)
      / NULLIF((SELECT SUM(Target) FROM t WHERE t.Store IS NOT DISTINCT FROM a.Store), 0) AS m2
  FROM segs g, stores a
)
SELECT * FROM m
