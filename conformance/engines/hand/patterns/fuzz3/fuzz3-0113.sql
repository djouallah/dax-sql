-- m0: the sales rows over the average, across months (Date's blank row: no last date, left out), of
-- the stock at the month's last date. m1: customers whose first order is on or after the first date.
-- m2: the rank of that average among genders: Customer does not reach Inventory, one value: 1.
WITH me AS (SELECT YearMonth, max("Date") AS d FROM "Date" GROUP BY 1),
     v AS (SELECT avg(oh) AS a FROM (SELECT (SELECT sum("On Hand") FROM Inventory i WHERE i."Date" = me.d) AS oh FROM me)),
     g AS (SELECT Gender FROM Customer UNION SELECT NULL),
     rk AS (SELECT 1 + count(*) FILTER (WHERE v.a > v.a) AS r FROM g, v),  -- every gender holds the same value
     cn AS (SELECT count(*) AS n FROM (SELECT CustomerKey FROM Sales GROUP BY 1
                                       HAVING min("Order Date") >= (SELECT min("Date") FROM "Date")))
SELECT (SELECT count(*) FROM Sales) / nullif(v.a, 0), nullif(cn.n, 0), rk.r FROM v, cn, rk
