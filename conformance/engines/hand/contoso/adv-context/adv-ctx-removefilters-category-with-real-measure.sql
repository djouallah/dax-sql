-- Category values (with the Direct Lake blank row) x Product colors (with Product's blank row);
-- Sales: both filters; No Category: the color filter only. Rows where either is not blank.
WITH f AS (SELECT s.Amount, c.Category, p.Color FROM Sales s
           LEFT JOIN Product p ON p.ProductKey = s.ProductKey
           LEFT JOIN Category c ON c.CategoryKey = p.CategoryKey),
cats AS (SELECT Category FROM Category UNION SELECT NULL),
cols AS (SELECT Color FROM Product UNION SELECT NULL),
g AS (SELECT cats.Category, cols.Color,
        (SELECT sum(Amount) FROM f WHERE f.Category IS NOT DISTINCT FROM cats.Category AND f.Color IS NOT DISTINCT FROM cols.Color) AS sales,
        (SELECT sum(Amount) FROM f WHERE f.Color IS NOT DISTINCT FROM cols.Color) AS nocat
      FROM cats, cols)
SELECT * FROM g WHERE sales IS NOT NULL OR nocat IS NOT NULL
ORDER BY Category NULLS FIRST, Color NULLS FIRST
