-- SUMMARIZECOLUMNS(Customer[City], Date[Quarter], Store[Store], Segment = Retail, m0, Total Cost,
-- AVERAGE(Quantity)). Retail's cities x quarters x stores. m0: 0 when no color c of VALUES(Color)
-- (unfiltered: Customer reaches Sales only) has IF(Total Cost of c > 0 and the group has sales,
-- MAX(Quantity) of the group, MAX(Target) of the group's quarter and store) > 10; else
-- DIVIDE(SUM(Discount) + Sales YTD, ABS(Total Cost)), YTD up to the quarter's last date.
WITH s AS (
  SELECT x.*, x.Quantity * x."Unit Price" AS amt, x.Quantity * x."Unit Cost" AS cost, x.Quantity * p.Weight AS wt,
    c.CustomerKey AS ck, p.Product, p.Brand, p.Color, c.Segment, c.City, st.Store, sp.Format, co.Country, r.Region,
    d."Date" AS dk, d.Year, d.Quarter, d.Month, d.Weekend
  FROM Sales x
  LEFT JOIN Product p ON p.ProductKey = x.ProductKey
  LEFT JOIN Customer c ON c.CustomerKey = x.CustomerKey
  LEFT JOIN Store st ON st.StoreKey = x.StoreKey
  LEFT JOIN StoreProfile sp ON sp.StoreKey = st.StoreKey
  LEFT JOIN Country co ON co.CountryKey = st.CountryKey
  LEFT JOIN Region r ON r.RegionKey = co.RegionKey
  LEFT JOIN "Date" d ON d."Date" = x."Order Date"
),
cs AS (SELECT * FROM s WHERE Segment = 'Retail'),
g AS (
  SELECT ci.City, q.Quarter, so.Store
  FROM (SELECT DISTINCT City FROM Customer WHERE Segment = 'Retail') ci,
       (SELECT DISTINCT Quarter FROM "Date" UNION SELECT NULL) q,
       (SELECT DISTINCT Store FROM Store UNION SELECT NULL) so
),
ncol AS (SELECT count(*) AS n FROM (SELECT DISTINCT Color FROM Product UNION SELECT NULL)),
tq AS (
  SELECT d.Quarter, st.Store, max(t.Target) AS mt FROM Target t
  LEFT JOIN "Date" d ON d."Date" = t."Date" LEFT JOIN Store st ON st.StoreKey = t.StoreKey GROUP BY ALL
),
gs AS (
  SELECT City, Quarter, Store, count(*) AS cnt, max(Quantity) AS mq, sum(Discount) AS sd, sum(cost) AS tc, avg(Quantity) AS aq
  FROM cs GROUP BY ALL
),
gc AS (
  SELECT City, Quarter, Store, count(*) AS npos FROM (
    SELECT City, Quarter, Store, Color FROM cs GROUP BY ALL HAVING sum(cost) > 0) GROUP BY ALL
),
ld AS (SELECT Quarter, max("Date") AS ld FROM "Date" GROUP BY Quarter),
y AS (
  SELECT g.City, g.Quarter, g.Store,
    (SELECT sum(amt) FROM cs WHERE cs.City = g.City AND cs.Store IS NOT DISTINCT FROM g.Store
       AND cs.dk BETWEEN date_trunc('year', ld.ld) AND ld.ld) AS ytd
  FROM g LEFT JOIN ld ON ld.Quarter = g.Quarter
),
j AS (
  SELECT g.City, g.Quarter, g.Store, coalesce(gs.cnt, 0) AS cnt, gs.mq, gs.sd, gs.tc, gs.aq, coalesce(gc.npos, 0) AS npos, tq.mt, y.ytd
  FROM g
  LEFT JOIN gs ON gs.City = g.City AND gs.Quarter IS NOT DISTINCT FROM g.Quarter AND gs.Store IS NOT DISTINCT FROM g.Store
  LEFT JOIN gc ON gc.City = g.City AND gc.Quarter IS NOT DISTINCT FROM g.Quarter AND gc.Store IS NOT DISTINCT FROM g.Store
  LEFT JOIN tq ON tq.Quarter IS NOT DISTINCT FROM g.Quarter AND tq.Store IS NOT DISTINCT FROM g.Store
  LEFT JOIN y ON y.City = g.City AND y.Quarter IS NOT DISTINCT FROM g.Quarter AND y.Store IS NOT DISTINCT FROM g.Store
),
m AS (
  SELECT City, Quarter, Store,
    CASE WHEN NOT ((npos > 0 AND cnt > 0 AND coalesce(mq, 0) > 10)
                   OR ((npos < (SELECT n FROM ncol) OR cnt = 0) AND coalesce(mt, 0) > 10)) THEN 0
         WHEN sd IS NULL AND ytd IS NULL THEN NULL
         WHEN tc IS NULL OR tc = 0 THEN NULL
         ELSE (coalesce(sd, 0) + coalesce(ytd, 0)) / abs(tc) END AS m0,
    tc AS m1, aq AS m2
  FROM j
)
SELECT * FROM m WHERE m0 IS NOT NULL OR m1 IS NOT NULL OR m2 IS NOT NULL
