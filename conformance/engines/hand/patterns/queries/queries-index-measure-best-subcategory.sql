-- 2023 by category: sales, and the subcategory of the category with the most sales (ties: by name;
-- a subcategory with no sales ranks after every one with sales).
WITH sc AS (
  SELECT c.Category, sc.Subcategory,
    (SELECT sum(x.Quantity * x."Net Price") FROM Sales x JOIN Product p ON p.ProductKey = x.ProductKey
       JOIN "Date" d ON d.Date = x."Order Date" WHERE p.SubcategoryKey = sc.SubcategoryKey AND d.Year = 2023) AS sales
  FROM Subcategory sc JOIN Category c ON c.CategoryKey = sc.CategoryKey),
g AS (SELECT Category, sum(sales) AS sales,
        arg_min(Subcategory, (sales IS NULL, -coalesce(sales, 0), Subcategory)) AS best
      FROM sc GROUP BY Category)
SELECT * FROM g WHERE sales IS NOT NULL OR best IS NOT NULL
ORDER BY Category
