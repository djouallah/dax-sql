-- Shaped filter (2023 Bikes, 2024 Clothing); an inner year 2024 keeps only the shape's categories;
-- KEEPFILTERS keeps the shape: 2024 Clothing.
WITH s AS (
  SELECT cat.Category, d.Year, s.Quantity * s."Net Price" AS amt
  FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
  JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey JOIN Category cat ON cat.CategoryKey = sc.CategoryKey
  JOIN "Date" d ON d."Date" = s."Order Date")
SELECT
  (SELECT SUM(amt) FROM s WHERE (Year = 2023 AND Category = 'Bikes') OR (Year = 2024 AND Category = 'Clothing')),
  (SELECT SUM(amt) FROM s WHERE Year = 2024 AND Category IN ('Bikes', 'Clothing')),
  (SELECT SUM(amt) FROM s WHERE Year = 2024 AND ((Year = 2023 AND Category = 'Bikes') OR (Year = 2024 AND Category = 'Clothing')))
