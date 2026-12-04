-- SUMMARIZE(Target, Year): each year's measures under the filter of its Target rows (the expanded
-- table: their dates and stores together, a store key matching no store being Store's blank row), so
-- the sales on a (date, store) a target of the year holds: the average sales per customer (the
-- reached customers, blank row too) and the total cost
WITH t AS (
  SELECT DISTINCT d.Year, t."Date" AS td, st.StoreKey AS sk
  FROM Target t LEFT JOIN "Date" d ON d."Date" = t."Date" LEFT JOIN Store st ON st.StoreKey = t.StoreKey
),
s AS (
  SELECT s."Order Date" AS od, st.StoreKey AS sk, c.CustomerKey AS ck,
         s.Quantity * s."Unit Price" AS amt, s.Quantity * s."Unit Cost" AS cost
  FROM Sales s LEFT JOIN Store st ON st.StoreKey = s.StoreKey LEFT JOIN Customer c ON c.CustomerKey = s.CustomerKey
),
x AS (
  SELECT y.Year, s.ck, s.amt, s.cost
  FROM (SELECT DISTINCT Year FROM t) y
  LEFT JOIN s ON EXISTS (SELECT 1 FROM t WHERE t.Year IS NOT DISTINCT FROM y.Year AND t.td = s.od AND t.sk IS NOT DISTINCT FROM s.sk)
)
SELECT Year,
  (SELECT AVG(a) FROM (SELECT ck, SUM(amt) AS a FROM x x2 WHERE x2.Year IS NOT DISTINCT FROM g.Year AND x2.amt IS NOT NULL GROUP BY ck)) AS m0,
  SUM(cost) AS m1
FROM x g GROUP BY Year
