-- Brand = Contoso and Color in (Black, Blue) on the same table are merged into the combinations
-- Product has: Contoso has no blue, so (Contoso, Black) only. By 'Date'[Year] (with Date's blank
-- row): those sales; with the brand removed, the filter left is Black (any brand); KEEPFILTERS of
-- Blue on top of it is empty; the colors visible then; with the color removed, Contoso's sales
WITH combo AS (
  SELECT DISTINCT Brand, Color FROM Product
  WHERE lower(Brand) = 'contoso' AND lower(Color) IN ('black', 'blue')
),
f AS (
  SELECT d.Year, p.Brand, p.Color, s.Quantity * s."Unit Price" AS amt
  FROM Sales AS s
  LEFT JOIN Product AS p ON p.ProductKey = s.ProductKey
  LEFT JOIN "Date" AS d ON d."Date" = s."Order Date"
),
g AS (SELECT DISTINCT Year FROM "Date" UNION SELECT NULL),
colors AS (  -- Product's colors in the filter left once the brand is removed
  SELECT string_agg(Color, ', ' ORDER BY Color COLLATE en_us) AS c
  FROM (SELECT DISTINCT Color FROM combo)
),
m AS (
  SELECT g.Year,
    (SELECT SUM(amt) FROM f WHERE f.Year IS NOT DISTINCT FROM g.Year
       AND EXISTS (SELECT 1 FROM combo WHERE combo.Brand = f.Brand AND combo.Color = f.Color)) AS sales,
    (SELECT SUM(amt) FROM f WHERE f.Year IS NOT DISTINCT FROM g.Year
       AND f.Color IN (SELECT Color FROM combo)) AS any_brand,
    (SELECT SUM(amt) FROM f WHERE f.Year IS NOT DISTINCT FROM g.Year
       AND f.Color IN (SELECT Color FROM combo) AND lower(f.Color) = 'blue') AS keep_blue,
    (SELECT c FROM colors) AS colors,
    (SELECT SUM(amt) FROM f WHERE f.Year IS NOT DISTINCT FROM g.Year
       AND f.Brand IN (SELECT Brand FROM combo)) AS any_color
  FROM g
)
SELECT * FROM m
WHERE sales IS NOT NULL OR any_brand IS NOT NULL OR keep_blue IS NOT NULL OR colors IS NOT NULL
   OR any_color IS NOT NULL
ORDER BY Year NULLS FIRST
