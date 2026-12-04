-- 2023: in each category, the product with the most sales (ties: by name).
WITH t AS (
  SELECT c.Category, p.Product, sum(x.Quantity * x."Net Price") AS sales
  FROM Sales x JOIN Product p ON p.ProductKey = x.ProductKey JOIN "Date" d ON d.Date = x."Order Date"
  JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey JOIN Category c ON c.CategoryKey = sc.CategoryKey
  WHERE d.Year = 2023 GROUP BY ALL)
SELECT Category, Product, sales FROM t
QUALIFY row_number() OVER (PARTITION BY Category ORDER BY sales DESC, Product) = 1
ORDER BY Category
