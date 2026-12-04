-- Under Color IN {Red, Blue}: Category (with its blank row) x those colors, a subtotal per
-- category and a grand total. ISINSCOPE(color) only on detail rows, ISFILTERED(color) always.
WITH f AS (SELECT s.Amount, c.Category, p.Color FROM Sales s
           LEFT JOIN Product p ON p.ProductKey = s.ProductKey
           LEFT JOIN Category c ON c.CategoryKey = p.CategoryKey),
cats AS (SELECT Category FROM Category UNION SELECT NULL),
cols AS (SELECT DISTINCT Color FROM Product WHERE Color IN ('Red', 'Blue')),
g AS (SELECT cats.Category, cols.Color, false AS ct, false AS lt,
        (SELECT sum(Amount) FROM f WHERE f.Category IS NOT DISTINCT FROM cats.Category AND f.Color = cols.Color) AS sales,
        true AS isc, true AS fc, true AS iscat
      FROM cats, cols
      UNION ALL
      SELECT cats.Category, NULL, false, true,
        (SELECT sum(Amount) FROM f WHERE f.Category IS NOT DISTINCT FROM cats.Category AND f.Color IN (SELECT Color FROM cols)),
        false, true, true
      FROM cats
      UNION ALL
      SELECT NULL, NULL, true, true, (SELECT sum(Amount) FROM f WHERE f.Color IN (SELECT Color FROM cols)), false, true, false)
SELECT Category, Color, ct, lt, sales, isc, fc, iscat FROM g
ORDER BY ct, Category NULLS FIRST, lt, Color NULLS FIRST
