-- Per color: its orders over 100 over its sales of the last date's year to date; the 3 highest (ties kept).
WITH yr AS (SELECT max("Date") AS last FROM "Date"),
r AS (SELECT p.Color,
        NULLIF(count(*) FILTER (WHERE s.Amount > 100), 0) AS big,
        sum(s.Amount) FILTER (WHERE s.OrderDate BETWEEN date_trunc('year', yr.last) AND yr.last) AS ytd
      FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey, yr GROUP BY p.Color),
v AS (SELECT Color, CASE WHEN coalesce(ytd, 0) <> 0 THEN big / ytd END AS m0 FROM r)
SELECT * FROM v WHERE m0 IS NOT NULL QUALIFY rank() OVER (ORDER BY m0 DESC) <= 3
