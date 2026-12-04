-- segment x quarter (each with its blank row): the total weight over 1000 (the distinct countries, 6,
-- never are; MAXX of the stores' distinct count never blank) -> the smallest target of the quarter (a
-- segment reaches no target), else the sales amount; times (the cell's average sales per customer
-- ranked among the months' of the quarter, ALL(Month) keeping the quarter, minus the margin %)
WITH segs AS (SELECT DISTINCT Segment FROM Customer UNION SELECT NULL),
qs AS (SELECT DISTINCT Quarter FROM "Date" UNION SELECT NULL),
months AS (SELECT DISTINCT Month FROM "Date" UNION SELECT NULL),
s AS (
  SELECT c.Segment, d.Quarter, d.Month, c.CustomerKey AS ck, s.Quantity * p.Weight AS w,
         s.Quantity * s."Unit Price" AS amt, s.Quantity * s."Unit Cost" AS cost
  FROM Sales s LEFT JOIN Customer c ON c.CustomerKey = s.CustomerKey LEFT JOIN "Date" d ON d."Date" = s."Order Date"
  LEFT JOIN Product p ON p.ProductKey = s.ProductKey
),
t AS (SELECT d.Quarter, t.Target FROM Target t LEFT JOIN "Date" d ON d."Date" = t."Date"),
pc AS (SELECT Segment, Quarter, Month, ck, SUM(amt) AS a FROM s GROUP BY ALL),
apc_m AS (SELECT Segment, Quarter, Month, AVG(a) AS v FROM pc GROUP BY ALL),
apc AS (SELECT Segment, Quarter, AVG(a) AS v FROM (SELECT Segment, Quarter, ck, SUM(a) AS a FROM pc GROUP BY ALL) GROUP BY ALL),
x AS (
  SELECT g.Segment, q.Quarter,
    (SELECT SUM(w) FROM s WHERE s.Segment IS NOT DISTINCT FROM g.Segment AND s.Quarter IS NOT DISTINCT FROM q.Quarter) AS tw,
    (SELECT SUM(amt) FROM s WHERE s.Segment IS NOT DISTINCT FROM g.Segment AND s.Quarter IS NOT DISTINCT FROM q.Quarter) AS sa,
    (SELECT SUM(cost) FROM s WHERE s.Segment IS NOT DISTINCT FROM g.Segment AND s.Quarter IS NOT DISTINCT FROM q.Quarter) AS tc,
    (SELECT MIN(Target) FROM t WHERE t.Quarter IS NOT DISTINCT FROM q.Quarter) AS mint,
    (SELECT v FROM apc WHERE apc.Segment IS NOT DISTINCT FROM g.Segment AND apc.Quarter IS NOT DISTINCT FROM q.Quarter) AS cur
  FROM segs g, qs q
),
y AS (
  SELECT x.*,
    1 + (SELECT COUNT(*) FROM months m WHERE COALESCE((SELECT v FROM apc_m a WHERE a.Segment IS NOT DISTINCT FROM x.Segment
           AND a.Quarter IS NOT DISTINCT FROM x.Quarter AND a.Month IS NOT DISTINCT FROM m.Month), 0) > COALESCE(cur, 0)) AS rk,
    CASE WHEN sa <> 0 THEN (sa - tc) / sa END AS mpct,
    GREATEST((SELECT COUNT(DISTINCT Country) FROM Country), COALESCE(tw, 0)) > 1000 AS big
  FROM x
)
-- a fixed decimal target times a number stays fixed decimal (4 places)
SELECT Segment, Quarter,
  CASE WHEN big THEN CAST(mint * (rk - COALESCE(mpct, 0)) AS DECIMAL(18, 4))::DOUBLE ELSE sa * (rk - COALESCE(mpct, 0)) END AS m0
FROM y WHERE CASE WHEN big THEN mint ELSE sa END IS NOT NULL
