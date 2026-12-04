-- Currencies (with Currency's blank row). The OR holds when the currency has sales:
-- MAX([Customer Distinct Products], [Sales USD]) is then not blank, and with no sales every measure of
-- the SWITCH is blank. Then DISTINCTCOUNT(Category[Category]) (Currency does not filter Category);
-- else the moving average over the last year's last three year-months of the currency's sales
-- (blank with no sales). TOPN 3 by m0 DESC, Currency ASC.
WITH cur AS (SELECT CurrencyCode, Currency FROM Currency UNION ALL SELECT NULL, NULL),
lasty AS (SELECT max("Year") AS y FROM "Date"),
lastym AS (SELECT DISTINCT YearMonth FROM "Date", lasty WHERE "Year" = lasty.y ORDER BY YearMonth DESC LIMIT 3),
r AS (
  SELECT cur.Currency,
    CASE WHEN EXISTS (SELECT 1 FROM Sales s WHERE s.CurrencyCode = cur.CurrencyCode)
      THEN (SELECT count(DISTINCT Category) FROM Category)
      ELSE (SELECT avg(v) FROM (
        SELECT sum(s.Quantity * s."Net Price") AS v FROM Sales s JOIN "Date" d ON d."Date" = s."Order Date"
        WHERE s.CurrencyCode = cur.CurrencyCode AND d.YearMonth IN (SELECT YearMonth FROM lastym)
        GROUP BY d.YearMonth))
    END AS m0
  FROM cur
)
SELECT Currency, m0 FROM r ORDER BY m0 DESC NULLS LAST, Currency ASC NULLS FIRST LIMIT 3
