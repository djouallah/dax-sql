-- By year: the average over the countries with orders of their largest order margin (the sum over
-- the order's brands of their margins); the largest order's sales.
WITH ob AS (SELECT d.Year, c.Country, sa."Order Number", p.Brand,
                   sum(sa.Quantity * sa."Net Price") - sum(sa.Quantity * sa."Unit Cost") AS margin,
                   sum(sa.Quantity * sa."Net Price") AS amt
            FROM Sales sa JOIN Customer c USING (CustomerKey) JOIN Product p USING (ProductKey)
            JOIN "Date" d ON d."Date" = sa."Order Date" GROUP BY ALL),
o AS (SELECT Year, Country, "Order Number", sum(margin) AS margin FROM ob GROUP BY ALL),
cm AS (SELECT Year, Country, max(margin) AS m FROM o GROUP BY ALL),
oa AS (SELECT Year, "Order Number", sum(amt) AS amt FROM ob GROUP BY ALL)
SELECT y.Year, (SELECT avg(m) FROM cm WHERE cm.Year = y.Year), (SELECT max(amt) FROM oa WHERE oa.Year = y.Year)
FROM (SELECT DISTINCT Year FROM oa) y ORDER BY 1
