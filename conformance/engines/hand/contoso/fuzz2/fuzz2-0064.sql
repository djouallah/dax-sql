-- Per month (with the blank row) and product color and name (with the blank row): the categories'
-- rank of the smallest return (the same value for each, no context transition: 1), and over the
-- month's years the smallest count of the product's sales from the year's start to the month's end.
WITH m AS (SELECT DISTINCT "Month" FROM "Date" UNION ALL SELECT NULL),
g AS (SELECT DISTINCT Color, Name FROM Product UNION ALL SELECT NULL, NULL),
v AS (SELECT min(ReturnQty) AS v FROM Returns),
rk AS (SELECT 1 + (SELECT count(*) FROM (SELECT DISTINCT v.v FROM (SELECT DISTINCT Category FROM Category UNION ALL SELECT NULL) c, v) x
                   WHERE coalesce(x.v, 0) > coalesce(v.v, 0)) AS r FROM v),
ym AS (SELECT "Year", "Month", min("Date") AS first, max("Date") AS last FROM "Date" GROUP BY "Year", "Month")
SELECT m."Month", g.Color, g.Name, abs(round(rk.r, 0)),
  (SELECT min(c) FROM (
     SELECT (SELECT nullif(count(*), 0) FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
              WHERE p.Color = g.Color AND p.Name = g.Name
                AND s.OrderDate BETWEEN make_date(ym."Year", 1, 1) AND ym.last) AS c
     FROM ym WHERE ym."Month" = m."Month"))
FROM m, g, rk
