-- Per quarter (blank row included): the SWITCH (average price > 0 -> line value; share < 10 -> sales
-- last year; else share) above 1, or share / quantity not blank -> the distinct prices; else the
-- return rate under the last city ascending. Top 3 by it descending, then quarter ascending.
WITH q AS (SELECT DISTINCT Quarter FROM "Date" UNION ALL SELECT NULL),
s AS (SELECT s.*, d."Year", d.Quarter, c.City, p.Price FROM Sales s JOIN "Date" d ON d."Date" = s.OrderDate
  JOIN Product p ON p.ProductKey = s.ProductKey JOIN Customer c ON c.CustomerKey = s.CustomerKey),
lastcity AS (SELECT max(City) AS City FROM Customer),
b AS (
  SELECT q.Quarter,
    (SELECT avg(Price) FROM Product) AS ap,
    (SELECT sum(Qty * Price) FROM s WHERE s.Quarter = q.Quarter) AS lv,
    (SELECT sum(Amount) FROM s WHERE s.Quarter = q.Quarter) / nullif((SELECT sum(Amount) FROM s WHERE s.Quarter = q.Quarter), 0) AS share,
    (SELECT sum(x.Amount) FROM s x WHERE x.Quarter = q.Quarter
       AND x."Year" + 1 IN (SELECT DISTINCT "Year" FROM "Date" WHERE Quarter = q.Quarter)) AS py,
    (SELECT sum(Qty) FROM s WHERE s.Quarter = q.Quarter) AS qty,
    (SELECT sum(r.ReturnQty) FROM Returns r JOIN "Date" d ON d."Date" = r."Date" WHERE d.Quarter = q.Quarter)::DOUBLE
      / nullif((SELECT sum(Qty) FROM s WHERE s.Quarter = q.Quarter AND s.City = (SELECT City FROM lastcity)), 0) AS rr
  FROM q),
r AS (
  SELECT Quarter, CASE WHEN coalesce(CASE WHEN coalesce(ap, 0) > 0 THEN lv WHEN coalesce(share, 0) < 10 THEN py ELSE share END, 0) > 1
      OR coalesce(share, qty) IS NOT NULL
    THEN (SELECT count(DISTINCT Price) FROM Product) ELSE rr END AS m0
  FROM b)
SELECT * FROM r ORDER BY m0 DESC NULLS LAST, Quarter ASC NULLS FIRST LIMIT 3
