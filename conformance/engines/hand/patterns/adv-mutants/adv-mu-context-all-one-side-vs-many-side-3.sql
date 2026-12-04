-- per category (and Category's blank row, whose subcategory is Subcategory's blank row): sales; the
-- largest subcategory's sales; ALL(Subcategory) removes the expanded Subcategory's filters (Category
-- too): every sale once per subcategory of the category
WITH s AS (
  SELECT sc.CategoryKey, p.SubcategoryKey, s.Quantity * s."Net Price" AS amt
  FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
  JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey
),
cat AS (SELECT CategoryKey, Category FROM Category UNION ALL SELECT NULL, NULL),
sub AS (SELECT CategoryKey, SubcategoryKey FROM Subcategory UNION ALL SELECT NULL, NULL),
subv AS (SELECT sub.CategoryKey, (SELECT SUM(amt) FROM s WHERE s.SubcategoryKey IS NOT DISTINCT FROM sub.SubcategoryKey) AS amt FROM sub),
c AS (
  SELECT c.Category,
    (SELECT SUM(amt) FROM s WHERE s.CategoryKey IS NOT DISTINCT FROM c.CategoryKey) AS amt,
    (SELECT MAX(amt) FROM subv WHERE subv.CategoryKey IS NOT DISTINCT FROM c.CategoryKey) AS mx,
    (SELECT COUNT(*) FROM subv WHERE subv.CategoryKey IS NOT DISTINCT FROM c.CategoryKey) * (SELECT SUM(amt) FROM s) AS tot
  FROM cat c
)
SELECT * FROM c WHERE amt IS NOT NULL OR mx IS NOT NULL OR tot IS NOT NULL
ORDER BY Category NULLS FIRST
