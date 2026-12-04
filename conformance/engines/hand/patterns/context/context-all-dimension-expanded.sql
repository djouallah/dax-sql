-- Red Lines: the category's red lines. Red Lines All Product: FILTER(ALL(Product)) replaces the
-- category filter (Product's expanded table holds Category), so every red line, on every row.
WITH l AS (
  SELECT c.Category AS cat, p.Color AS color
  FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
  JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey
  JOIN Category c ON c.CategoryKey = sc.CategoryKey),
allred AS (SELECT count(*) FILTER (WHERE color = 'Red') AS n FROM l)
SELECT c.Category, (SELECT nullif(count(*), 0) FROM l WHERE l.cat = c.Category AND l.color = 'Red'), nullif(allred.n, 0)
FROM (SELECT DISTINCT Category FROM Category UNION ALL SELECT NULL) c, allred
