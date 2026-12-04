-- m0 [Orders]. m1: [Customers To Date] counts customers (never past 1000) for each month of
-- VALUES('Date'[Month]): the FILTER keeps none, COUNTROWS is BLANK. m2: the SWITCH's branch, then
-- [Inventory Avg Month End] over VALUES('Date'[YearMonth]) (its blank row: BLANK, skipped):
-- each month's on hand at the month's last date, averaged.
WITH ctd AS (
       SELECT m.Month, (SELECT count(DISTINCT s.CustomerKey) FROM Sales s WHERE s."Order Date" <= m.maxd) AS c
       FROM (SELECT Month, max("Date") AS maxd FROM "Date" GROUP BY ALL) m),
     rep AS (SELECT count(*) AS n FROM (SELECT CustomerKey FROM Sales GROUP BY ALL HAVING count(DISTINCT "Order Number") > 1)),
     bikes AS (SELECT count(DISTINCT s."Order Number") AS n FROM Sales s JOIN Product p USING (ProductKey)
               JOIN Subcategory sc USING (SubcategoryKey) JOIN Category k USING (CategoryKey) WHERE k.Category = 'Bikes'),
     sw AS (SELECT CASE WHEN (SELECT n FROM rep) > 100 THEN (SELECT count(*) FROM Sales)
                        WHEN (SELECT min(Quantity) FROM Sales) < 10 THEN (SELECT nullif(n, 0) FROM bikes)
                        ELSE (SELECT avg("On Hand") FROM Inventory) END AS v),
     me AS (SELECT ym.YearMonth,
              (SELECT sum(i."On Hand") FROM Inventory i WHERE i."Date" = ym.lastd) AS v
            FROM (SELECT YearMonth, max("Date") AS lastd FROM "Date" GROUP BY ALL) ym)
SELECT (SELECT count(DISTINCT "Order Number") FROM Sales),
       (SELECT nullif(count(*), 0) FROM ctd WHERE c > 1000),
       CASE WHEN (SELECT v FROM sw) IS NULL THEN 0 ELSE (SELECT avg(v) FROM me) END
