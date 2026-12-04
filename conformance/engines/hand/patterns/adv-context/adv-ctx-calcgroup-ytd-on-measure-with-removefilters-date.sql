-- Per year and quarter, d = the quarter's last date. Cumulative: distinct customers ordering up to d.
-- Under the YTD item its REMOVEFILTERS(Date) clears the YTD dates: the same. Customers YTD: the year's start to d.
WITH g AS (SELECT Year, Quarter, max("Date") AS d FROM "Date" GROUP BY Year, Quarter),
r AS (
  SELECT g.Year, g.Quarter,
    (SELECT NULLIF(count(DISTINCT CustomerKey), 0) FROM Sales WHERE "Order Date" <= g.d) AS cum,
    (SELECT NULLIF(count(DISTINCT CustomerKey), 0) FROM Sales WHERE "Order Date" <= g.d AND year("Order Date") = g.Year) AS ytd
  FROM g)
SELECT Year, Quarter, cum, cum, ytd FROM r
WHERE cum IS NOT NULL OR ytd IS NOT NULL
ORDER BY Year, Quarter
