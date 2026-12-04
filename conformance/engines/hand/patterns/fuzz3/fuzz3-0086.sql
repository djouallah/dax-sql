-- One row, the grand total.
-- m0: when distinct products over the sales amount (sales delivered on any date) passes 1, the
-- exchange rate at the last date with rates over the largest budget; else customers reached by Sales over the largest net price of the last year to date
-- (the Date table's last year: DATESYTD of every date).
-- m1: day names (Date's blank row too) whose 30 days up to their last date have sales over 1 (the
-- blank row: no last date, no period).
-- m2: the length of the first 3 characters of the cities (Customer's blank row first) joined by '|'.
WITH amt AS (SELECT sum(Quantity * "Net Price") AS a, count(DISTINCT ProductKey) AS np FROM Sales
             WHERE "Delivery Date" IN (SELECT "Date" FROM "Date")),
     lastd AS (SELECT max("Date") AS d FROM "Date"),
     ytd AS (SELECT max(s."Net Price") AS mx FROM Sales s, lastd
             WHERE s."Order Date" BETWEEN make_date(year(lastd.d), 1, 1) AND lastd.d),
     cust AS (SELECT count(*) AS n FROM Customer WHERE CustomerKey IN (SELECT CustomerKey FROM Sales)),
     a AS (
  SELECT CASE WHEN abs(np / a) > 1
              THEN coalesce((SELECT avg(Rate) FROM ExchangeRate WHERE "Date" = (SELECT max("Date") FROM ExchangeRate
                               WHERE "Date" <= lastd.d)), 0) / round((SELECT max(Budget) FROM Budget), 1)
              ELSE coalesce(cust.n, 0) / ytd.mx END AS m0
  FROM amt, cust, ytd, lastd),
     dn AS (SELECT "Day Name" AS dn, max("Date") AS d FROM "Date" GROUP BY 1 UNION ALL SELECT NULL, NULL),
     r AS (SELECT dn.dn, (SELECT sum(Quantity * "Net Price") FROM Sales
                          WHERE "Order Date" > dn.d - INTERVAL 30 DAY AND "Order Date" <= dn.d) AS amt FROM dn),
     m1 AS (SELECT count(*) FILTER (WHERE amt > 1) AS n FROM r),
     cities AS (SELECT City FROM Customer UNION SELECT NULL),
     m2 AS (SELECT length(left(upper(string_agg(coalesce(City, ''), '|' ORDER BY City NULLS FIRST)), 3)) AS n FROM cities)
SELECT a.m0, nullif(m1.n, 0), m2.n FROM a, m1, m2
