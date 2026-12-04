-- Role France: Customer, and through it Sales, holds French customers only. Per year:
--   acct  = SUMX(Account, [Sales Amount]): each account's French customers' sales (AccountCustomer
--           filters Customer both ways);
--   test  = IF(acct > 1000, MAX(Net Price), [Budget Allocated by Day]) (whole months: the year's budget);
--   m0    = test > 1: [Context Brand Rank] with no brand in context: 1 + brands selling more than all;
--           else dense rank (DESC) of AVERAGE(Net Price) among the year's months < 10: [ABC Product
--           Cumulative %], blank without one product; else AVERAGE(Quantity).
-- TOPN(1, ..., m0 ASC) keeps every tie.
WITH fs AS (
  SELECT s.*, s.Quantity * s."Net Price" AS amt, d."Year", d.Month, p.Brand
  FROM Sales s
  JOIN Customer c ON c.CustomerKey = s.CustomerKey AND c.Country = 'France'
  JOIN "Date" d ON d."Date" = s."Order Date"
  JOIN Product p ON p.ProductKey = s.ProductKey
),
years AS (SELECT DISTINCT "Year" FROM "Date"),
acct AS (
  SELECT fs."Year", sum(fs.amt) AS v
  FROM AccountCustomer ac JOIN Account a ON a.AccountKey = ac.AccountKey
  JOIN fs ON fs.CustomerKey = ac.CustomerKey
  GROUP BY fs."Year"
),
budget AS (
  SELECT d."Year", sum(b.Budget) AS v
  FROM Budget b JOIN (SELECT DISTINCT "Year", YearMonth FROM "Date") d ON d.YearMonth = b.YearMonth
  GROUP BY d."Year"
),
yr AS (
  SELECT y."Year", sum(fs.amt) AS sales, max(fs."Net Price") AS maxprice, avg(fs."Net Price") AS avgprice,
    avg(fs.Quantity) AS avgqty
  FROM years y LEFT JOIN fs ON fs."Year" = y."Year"
  GROUP BY y."Year"
),
r AS (
  SELECT yr."Year",
    CASE
      WHEN coalesce(CASE WHEN coalesce(a.v, 0) > 1000 THEN yr.maxprice ELSE bu.v END, 0) > 1 THEN
        CASE WHEN yr.sales IS NOT NULL THEN 1 + (SELECT count(*) FROM
          (SELECT Brand, sum(amt) AS v FROM fs WHERE fs."Year" = yr."Year" GROUP BY Brand) b
          WHERE b.v > yr.sales) END
      WHEN 1 + (SELECT count(DISTINCT v) FROM
          (SELECT avg("Net Price") AS v FROM fs WHERE fs."Year" = yr."Year" GROUP BY Month) m
          WHERE m.v > coalesce(yr.avgprice, 0)) < 10 THEN NULL
      ELSE yr.avgqty
    END AS m0
  FROM yr
  LEFT JOIN acct a ON a."Year" = yr."Year"
  LEFT JOIN budget bu ON bu."Year" = yr."Year"
),
k AS (SELECT * FROM r WHERE m0 IS NOT NULL)
SELECT "Year", m0 FROM k WHERE m0 = (SELECT min(m0) FROM k)
