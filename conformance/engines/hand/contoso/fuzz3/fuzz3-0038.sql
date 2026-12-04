-- Per month (Date's blank row included): RANKX over ALL(Customer[City]) (blank row included). No CALCULATE: the month
-- and the city reach only the measures (context transition); MAX(Sales[Qty]) is the whole table's.
-- Value: [Avg Price] + IF(OR([Return Rate] > 1000, [Target Total] not blank), [Returned], MAX(Sales[Qty])); top 2, ties by month.
WITH months AS (SELECT DISTINCT "Month" FROM "Date" UNION ALL SELECT NULL),
cities AS (SELECT DISTINCT City FROM Customer UNION ALL SELECT NULL),
ap AS (SELECT avg(Price) AS a FROM Product),
mq AS (SELECT max(Qty) AS q FROM Sales),
ret AS (SELECT m."Month", (SELECT sum(x.ReturnQty) FROM Returns x JOIN "Date" d ON d."Date" = x."Date" WHERE d."Month" IS NOT DISTINCT FROM m."Month") AS r FROM months m),
cell AS (
  SELECT m."Month", false AS allc,
    (SELECT sum(s.Qty) FROM Sales s JOIN "Date" d ON d."Date" = s.OrderDate JOIN Customer cu ON cu.CustomerKey = s.CustomerKey
      WHERE d."Month" IS NOT DISTINCT FROM m."Month" AND cu.City IS NOT DISTINCT FROM c.City) AS q,
    (SELECT sum(t.Target) FROM CityTarget t WHERE t.City IN (SELECT City FROM Customer cu WHERE cu.City IS NOT DISTINCT FROM c.City)) AS tt
  FROM months m, cities c
  UNION ALL
  SELECT m."Month", true,
    (SELECT sum(s.Qty) FROM Sales s JOIN "Date" d ON d."Date" = s.OrderDate WHERE d."Month" IS NOT DISTINCT FROM m."Month"),
    (SELECT sum(Target) FROM CityTarget)
  FROM months m),
v AS (
  SELECT cell.*, (SELECT a FROM ap) + coalesce(CASE WHEN coalesce(CASE WHEN q IS NULL OR q = 0 THEN NULL ELSE ret.r / q END, 0) > 1000 OR tt IS NOT NULL
      THEN ret.r ELSE (SELECT q FROM mq) END, 0) AS val
  FROM cell JOIN ret ON ret."Month" IS NOT DISTINCT FROM cell."Month"),
rk AS (
  SELECT a."Month", 1 + (SELECT count(*) FROM v b WHERE NOT b.allc AND b."Month" IS NOT DISTINCT FROM a."Month" AND b.val > a.val) AS m0
  FROM v a WHERE a.allc)
SELECT "Month", m0 FROM rk QUALIFY rank() OVER (ORDER BY m0 DESC, "Month" ASC NULLS FIRST) <= 2
