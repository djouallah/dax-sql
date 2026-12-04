-- Paris role: Customer holds Paris's customers, Sales theirs. Per city: if the best customer's sales
-- pass 1000 the largest quantity, else the return rate; above 1 -> line value over the city's
-- customers; else the dense rank of the average quantity among years below 10 -> orders; else the
-- average quantity. Blank results dropped, then the smallest kept (ties too).
WITH cu AS (SELECT * FROM Customer WHERE City = 'Paris'),
s AS (SELECT s.*, cu.City, cu.Customer, d."Year" FROM Sales s JOIN cu ON cu.CustomerKey = s.CustomerKey LEFT JOIN "Date" d ON d."Date" = s.OrderDate),
cities AS (SELECT DISTINCT City FROM cu UNION ALL SELECT NULL),
yrs AS (SELECT DISTINCT "Year" FROM "Date" UNION ALL SELECT NULL),
base AS (
  SELECT c.City,
    (SELECT max(t) FROM (SELECT sum(Amount) t FROM s WHERE s.City = c.City GROUP BY Customer)) AS best,
    (SELECT max(Qty) FROM s WHERE s.City = c.City) AS maxq,
    (SELECT sum(ReturnQty) FROM Returns)::DOUBLE / nullif((SELECT sum(Qty) FROM s WHERE s.City = c.City), 0) AS rr,
    (SELECT sum(s.Qty * p.Price) FROM s JOIN Product p ON p.ProductKey = s.ProductKey WHERE s.City = c.City) AS lv,
    (SELECT NULLIF(count(*), 0) FROM s WHERE s.City = c.City) AS orders,
    (SELECT avg(Qty) FROM s WHERE s.City = c.City) AS avgq,
    (SELECT 1 + count(DISTINCT coalesce(v, 0)) FILTER (WHERE coalesce(v, 0) > coalesce((SELECT avg(Qty) FROM s WHERE s.City = c.City), 0))
       FROM (SELECT (SELECT avg(Qty) FROM s WHERE s.City = c.City AND s."Year" IS NOT DISTINCT FROM y."Year") v FROM yrs y)) AS rk
  FROM cities c),
r AS (
  SELECT City, CASE
    WHEN coalesce(CASE WHEN coalesce(best, 0) > 1000 THEN maxq ELSE rr END, 0) > 1 THEN lv
    WHEN rk < 10 THEN orders
    ELSE avgq END AS m0
  FROM base)
SELECT * FROM r WHERE m0 IS NOT NULL AND m0 = (SELECT min(m0) FROM r WHERE m0 IS NOT NULL)
