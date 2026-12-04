-- By category: sales, and the sum over the category's brands of each brand's sales in every category.
WITH s AS (
  SELECT sc.CategoryKey, p.Brand, s.Quantity * s."Net Price" AS amt
  FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey),
c AS (SELECT CategoryKey, Category FROM Category UNION ALL SELECT NULL, NULL),
cb AS (SELECT DISTINCT sc.CategoryKey, p.Brand FROM Product p JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey),
m AS (
  SELECT c.Category,
    (SELECT SUM(amt) FROM s WHERE s.CategoryKey IS NOT DISTINCT FROM c.CategoryKey) AS sales,
    (SELECT SUM(s.amt) FROM cb JOIN s ON s.Brand = cb.Brand WHERE cb.CategoryKey IS NOT DISTINCT FROM c.CategoryKey) AS be
  FROM c)
SELECT * FROM m WHERE sales IS NOT NULL OR be IS NOT NULL
