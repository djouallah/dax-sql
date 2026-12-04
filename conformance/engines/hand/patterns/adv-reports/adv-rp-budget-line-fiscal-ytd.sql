-- Fiscal YTD (year end 6/30) by Year Month for 2023 and 2024: sales, budget and the manual fiscal YTD.
WITH m AS (SELECT "Year Month" AS ym, max("Date") AS lastd, max("Fiscal Year") AS fy FROM "Date"
           WHERE Year IN (2023, 2024) GROUP BY "Year Month"),
w AS (SELECT ym, lastd, fy,
             make_date(CASE WHEN month(lastd) >= 7 THEN year(lastd) ELSE year(lastd) - 1 END, 7, 1) AS fstart FROM m),
sales AS (SELECT s."Order Date" AS d, s.Quantity * s."Net Price" AS amt FROM Sales s)
SELECT w.ym,
  (SELECT sum(amt) FROM sales WHERE d BETWEEN w.fstart AND w.lastd),
  (SELECT sum(b.Budget) FROM Budget b WHERE b.YearMonth IN
      (SELECT YearMonth FROM "Date" WHERE "Date" BETWEEN w.fstart AND w.lastd)),
  (SELECT sum(amt) FROM sales JOIN "Date" dd ON dd."Date" = sales.d WHERE dd."Fiscal Year" = w.fy AND dd."Date" <= w.lastd)
FROM w ORDER BY w.ym
