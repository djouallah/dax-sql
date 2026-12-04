-- Per month and quarter: the largest, over cities, of twice the average return of black products plus
-- the city's target; the rank, among customers, of the month's line value twice plus its sales.
WITH mq AS (SELECT DISTINCT Month, Quarter FROM "Date" UNION SELECT NULL, NULL),
ci AS (SELECT DISTINCT City FROM Customer UNION SELECT NULL),
cu AS (SELECT DISTINCT Customer FROM Customer UNION SELECT NULL),
rf AS (SELECT x.*, d.Month, d.Quarter FROM Returns x JOIN Product p ON p.ProductKey = x.ProductKey JOIN "Date" d ON d."Date" = x."Date" WHERE p.Color = 'Black'),
sf AS (SELECT s.*, p.Price, c.Customer, d.Month, d.Quarter FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
       JOIN Customer c ON c.CustomerKey = s.CustomerKey JOIN "Date" d ON d."Date" = s.OrderDate),
m0 AS (
  SELECT mq.Month, mq.Quarter,
         max(CASE WHEN a.v IS NULL AND t.v IS NULL THEN NULL ELSE coalesce(a.v * 2, 0) + coalesce(t.v, 0) END) AS m0
  FROM mq, ci,
       LATERAL (SELECT avg(ReturnQty) AS v FROM rf WHERE rf.Month = mq.Month AND rf.Quarter = mq.Quarter) a,
       LATERAL (SELECT sum(Target) AS v FROM CityTarget x WHERE x.City = ci.City) t
  GROUP BY ALL),
val AS (
  SELECT mq.Month, mq.Quarter, cu.Customer,
         coalesce((SELECT sum(Qty * Price) * 2 + sum(Amount) FROM sf WHERE sf.Month = mq.Month AND sf.Quarter = mq.Quarter AND sf.Customer = cu.Customer), 0) AS v
  FROM mq, cu),
cur AS (
  SELECT mq.Month, mq.Quarter,
         coalesce((SELECT sum(Qty * Price) * 2 + sum(Amount) FROM sf WHERE sf.Month = mq.Month AND sf.Quarter = mq.Quarter), 0) AS v
  FROM mq),
m1 AS (SELECT cur.Month, cur.Quarter,
              1 + (SELECT count(*) FROM val WHERE val.Month IS NOT DISTINCT FROM cur.Month AND val.Quarter IS NOT DISTINCT FROM cur.Quarter AND val.v > cur.v) AS m1
       FROM cur)
SELECT m0.Month, m0.Quarter, m0.m0, m1.m1
FROM m0 JOIN m1 ON m1.Month IS NOT DISTINCT FROM m0.Month AND m1.Quarter IS NOT DISTINCT FROM m0.Quarter
