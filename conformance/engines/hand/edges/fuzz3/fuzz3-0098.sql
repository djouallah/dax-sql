-- SUMMARIZE(Sales, Quarter, Segment): each group's measures under the filter of its Sales rows (the
-- expanded table) and the Flagship profiles (KEEPFILTERS; profile -> Store both ways). The customers
-- never exceed 10; the targets reached are those whose (date, store, brand) is a group's sale's at a
-- Flagship store (the filter holds those columns together; brand many to many, blank to blank): their
-- largest under 100
-- (blank counts as 0) -> sales vs target, else the distinct non-blank customers
WITH s AS (
  SELECT d.Quarter, c.Segment, s."Order Date" AS od, st.StoreKey AS sk, sp.Format, p.Brand, s.CustomerKey AS ck,
         s.Quantity * s."Unit Price" AS amt
  FROM Sales s LEFT JOIN "Date" d ON d."Date" = s."Order Date" LEFT JOIN Customer c ON c.CustomerKey = s.CustomerKey
  LEFT JOIN Store st ON st.StoreKey = s.StoreKey LEFT JOIN StoreProfile sp ON sp.StoreKey = st.StoreKey
  LEFT JOIN Product p ON p.ProductKey = s.ProductKey
),
g AS (SELECT DISTINCT Quarter, Segment FROM s),
t AS (SELECT t."Date" AS td, st.StoreKey AS sk, t.Brand, t.Target FROM Target t LEFT JOIN Store st ON st.StoreKey = t.StoreKey),
x AS (
  SELECT g.Quarter, g.Segment,
    (SELECT SUM(amt) FROM s WHERE s.Quarter IS NOT DISTINCT FROM g.Quarter AND s.Segment IS NOT DISTINCT FROM g.Segment AND s.Format = 'Flagship') AS sa,
    (SELECT COUNT(DISTINCT ck) FROM s WHERE s.Quarter IS NOT DISTINCT FROM g.Quarter AND s.Segment IS NOT DISTINCT FROM g.Segment AND s.Format = 'Flagship') AS cnb,
    (SELECT COUNT(*) FROM Customer c WHERE c.Segment IS NOT DISTINCT FROM g.Segment
       AND c.CustomerKey IN (SELECT ck FROM s WHERE s.Quarter IS NOT DISTINCT FROM g.Quarter AND s.Segment IS NOT DISTINCT FROM g.Segment AND s.Format = 'Flagship')) AS custs,
    (SELECT SUM(Target) FROM t WHERE
       EXISTS (SELECT 1 FROM s WHERE s.Quarter IS NOT DISTINCT FROM g.Quarter AND s.Segment IS NOT DISTINCT FROM g.Segment
               AND s.od = t.td AND s.sk IS NOT DISTINCT FROM t.sk AND s.Brand IS NOT DISTINCT FROM t.Brand AND s.Format = 'Flagship')) AS ta,
    (SELECT MAX(Target) FROM t WHERE
       EXISTS (SELECT 1 FROM s WHERE s.Quarter IS NOT DISTINCT FROM g.Quarter AND s.Segment IS NOT DISTINCT FROM g.Segment
               AND s.od = t.td AND s.sk IS NOT DISTINCT FROM t.sk AND s.Brand IS NOT DISTINCT FROM t.Brand AND s.Format = 'Flagship')) AS mt
  FROM g
)
SELECT Quarter, Segment,
  CASE WHEN custs > 10 THEN ta
       WHEN COALESCE(mt, 0) < 100 THEN sa / NULLIF(ta, 0)
       ELSE NULLIF(cnb, 0) END AS m0
FROM x
