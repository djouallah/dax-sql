-- m0: the sales to customers holding no account pass 1: the budget, else the average daily rate.
-- m1: no month is -1: no date, no closing balance. m2: no product or subcategory filtered and every
-- day of the selected months selected (all dates): the budget.
WITH nb AS (SELECT sum(Quantity * "Net Price") AS v FROM Sales WHERE CustomerKey NOT IN (SELECT CustomerKey FROM AccountCustomer)),
     bud AS (SELECT sum(Budget)::DOUBLE AS v FROM Budget),
     -- [Avg Daily Rate Relationship]: over the dates, the average rate at the last date with rates up to it
     rd AS (SELECT d."Date", (SELECT avg(Rate) FROM ExchangeRate e WHERE e."Date" = (SELECT max("Date") FROM ExchangeRate WHERE "Date" <= d."Date")) AS r
            FROM "Date" d),
     adr AS (SELECT avg(r) AS v FROM rd),
     m1 AS (SELECT (SELECT sum(i."On Hand") FROM Inventory i WHERE i."Date" = (SELECT last_day(max("Date")) FROM "Date" WHERE Month = -1)) AS v),
     m2 AS (SELECT CASE WHEN (SELECT count(*) FROM "Date") = (SELECT count(*) FROM "Date" WHERE YearMonth IN (SELECT YearMonth FROM "Date"))
                        THEN bud.v END AS v FROM bud)
SELECT CASE WHEN coalesce(nb.v, 0) > 1 THEN bud.v ELSE adr.v END, m1.v, m2.v FROM nb, bud, adr, m1, m2
