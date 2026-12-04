-- Year by customer (blank rows too). m0: the length of all cities (with Customer's blank row)
-- joined by commas, on every row. m1: the SWITCH over returns, ship-date sales and big orders.
WITH y AS (SELECT DISTINCT Year FROM "Date" UNION ALL SELECT NULL),
c AS (SELECT DISTINCT Customer FROM Customer UNION ALL SELECT NULL),
cities AS (SELECT DISTINCT City FROM Customer UNION ALL SELECT NULL),
m0 AS (SELECT length(string_agg(coalesce(City, ''), ',')) AS m0 FROM cities),
f AS (SELECT s.*, cu.Customer, d.Year, ds.Year AS ShipYear, p.Color FROM Sales s
      JOIN Customer cu ON cu.CustomerKey = s.CustomerKey JOIN Product p ON p.ProductKey = s.ProductKey
      JOIN "Date" d ON d."Date" = s.OrderDate JOIN "Date" ds ON ds."Date" = s.ShipDate),
x AS (SELECT y.Year, c.Customer,
             (SELECT sum(r.ReturnQty) FROM Returns r JOIN "Date" d ON d."Date" = r."Date" WHERE d.Year = y.Year) AS ret,
             (SELECT nullif(count(*), 0) FROM f WHERE f.Year = y.Year AND f.Customer = c.Customer AND f.Amount > 100) AS bo,
             (SELECT sum(Amount) FROM f WHERE f.Year = y.Year AND f.Customer = c.Customer) AS sa,
             (SELECT max(Qty) FROM f WHERE f.Year = y.Year AND f.Customer = c.Customer) AS mq,
             (SELECT sum(Qty) FROM f WHERE f.Year = y.Year AND f.Customer = c.Customer) AS qty,
             (SELECT min(v) FROM (SELECT sum(Amount) AS v FROM f WHERE f.ShipYear = y.Year AND f.Customer = c.Customer GROUP BY Color)) AS ship
      FROM y, c)
SELECT x.Year, x.Customer, m0.m0,
       CASE WHEN coalesce(round(x.ret, 0) / nullif(coalesce(greatest(coalesce(x.bo, x.sa), coalesce(x.sa, x.bo)), 0), 0), 0) > 1
              THEN (SELECT avg(r.ReturnQty) FROM Returns r JOIN "Date" d ON d."Date" = r."Date" WHERE d.Year = x.Year)
            WHEN coalesce(x.ship, 0) < 10 THEN x.mq / x.bo
            ELSE x.ret / x.qty END
FROM x, m0
