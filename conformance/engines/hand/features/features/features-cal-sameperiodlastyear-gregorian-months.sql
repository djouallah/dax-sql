WITH s AS (SELECT d."Year", d."Month Number", SUM(x."Amount") AS amt FROM "Date" d LEFT JOIN "Sales" x USING ("Date") GROUP BY ALL),
y AS (SELECT "Year", LAG("Year") OVER (ORDER BY "Year") AS prev FROM (SELECT DISTINCT "Year" FROM "Date")),
r AS (
  SELECT s."Year", s."Month Number", s.amt AS sales,
    (SELECT p.amt FROM s p WHERE p."Year" = y.prev AND p."Month Number" = s."Month Number") AS py
  FROM s JOIN y USING ("Year")
)
SELECT * FROM r WHERE COALESCE(sales, py) IS NOT NULL ORDER BY "Year", "Month Number"
