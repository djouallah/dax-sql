-- 2024 only; every (Category, Subcategory) pair of the crossjoin (blank rows included) has the
-- ALL(Sales) grand total (every year); the category's 2024 sales where the category is the
-- subcategory's or a blank row.
WITH s AS (
  SELECT sc.CategoryKey, p.SubcategoryKey, d.Year, s.Quantity * s."Net Price" AS amt
  FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
  JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey
  JOIN "Date" d ON d.Date = s."Order Date"
),
cat AS (SELECT CategoryKey, Category FROM Category UNION ALL SELECT NULL, NULL),
sub AS (SELECT SubcategoryKey, Subcategory FROM Subcategory UNION ALL SELECT NULL, NULL)
SELECT c.Category, b.Subcategory,
  (SELECT SUM(amt) FROM s WHERE s.Year = 2024 AND s.CategoryKey IS NOT DISTINCT FROM c.CategoryKey AND s.SubcategoryKey IS NOT DISTINCT FROM b.SubcategoryKey),
  (SELECT SUM(amt) FROM s WHERE s.Year = 2024 AND s.CategoryKey IS NOT DISTINCT FROM c.CategoryKey),
  (SELECT SUM(amt) FROM s WHERE s.Year = 2024 AND s.CategoryKey IS NOT DISTINCT FROM c.CategoryKey),
  (SELECT SUM(amt) FROM s)
FROM cat c, sub b
ORDER BY c.Category NULLS FIRST, b.Subcategory NULLS FIRST
