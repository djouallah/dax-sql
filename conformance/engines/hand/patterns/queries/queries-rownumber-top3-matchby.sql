-- 2022 sales by category and product, numbered by sales (then product key) within the category;
-- the first three of each.
WITH t AS (
  SELECT c.Category, p.ProductKey, p.Product, sum(s.Quantity * s."Net Price") AS amt
  FROM Sales s JOIN "Date" d ON d.Date = s."Order Date" JOIN Product p ON p.ProductKey = s.ProductKey
  JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey JOIN Category c ON c.CategoryKey = sc.CategoryKey
  WHERE d.Year = 2022 GROUP BY ALL),
n AS (SELECT *, row_number() OVER (PARTITION BY Category ORDER BY amt DESC, ProductKey) AS rn FROM t)
SELECT * FROM n WHERE rn <= 3 ORDER BY Category, rn
