-- 2024 by category (the Category blank row too, its measures not all blank): sales; every year's
-- sales; the 2024 total; the 2024 total again (the category grouping dropped).
WITH s AS (
  SELECT sc.CategoryKey, d.Year, s.Quantity * s."Net Price" AS amt
  FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
  JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey JOIN "Date" d ON d."Date" = s."Order Date"),
c AS (SELECT CategoryKey, Category FROM Category UNION ALL SELECT NULL, NULL)
SELECT c.Category,
  (SELECT SUM(amt) FROM s WHERE s.Year = 2024 AND s.CategoryKey IS NOT DISTINCT FROM c.CategoryKey),
  (SELECT SUM(amt) FROM s),
  (SELECT SUM(amt) FROM s WHERE s.Year = 2024),
  (SELECT SUM(amt) FROM s WHERE s.Year = 2024)
FROM c
