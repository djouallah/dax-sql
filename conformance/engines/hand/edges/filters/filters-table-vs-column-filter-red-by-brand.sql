-- By Product[Brand] (with Product's blank row): sales, and red sales where the filter on color is
-- added to the brand (a column filter, KEEPFILTERS, FILTER over the visible Product or Sales rows)
-- or replaces the brand too (FILTER over ALL(Product), or over ALL(Sales), whose expanded table
-- carries Product's columns): every brand's red sales
WITH f AS (
  SELECT p.Brand, lower(COALESCE(p.Color, '')) = 'red' AS red, s.Quantity * s."Unit Price" AS amt
  FROM Sales AS s LEFT JOIN Product AS p ON p.ProductKey = s.ProductKey
),
g AS (SELECT DISTINCT Brand FROM Product UNION SELECT NULL),
m AS (
  SELECT g.Brand,
    (SELECT SUM(amt) FROM f WHERE f.Brand IS NOT DISTINCT FROM g.Brand) AS sales,
    (SELECT SUM(amt) FROM f WHERE f.Brand IS NOT DISTINCT FROM g.Brand AND red) AS red,
    (SELECT SUM(amt) FROM f WHERE red) AS red_all
  FROM g
)
SELECT Brand, sales, red, red, red, red_all, red, red_all FROM m
WHERE sales IS NOT NULL OR red IS NOT NULL OR red_all IS NOT NULL
ORDER BY Brand IS NOT NULL, Brand COLLATE en_us
