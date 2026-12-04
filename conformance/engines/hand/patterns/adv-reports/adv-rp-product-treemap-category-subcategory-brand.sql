-- Sales per category, subcategory and brand, the largest first.

SELECT c.Category, sc.Subcategory, p.Brand, SUM(s.Quantity * s."Net Price") AS amt
FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey
JOIN Category c ON c.CategoryKey = sc.CategoryKey
GROUP BY ALL ORDER BY amt DESC, c.Category, sc.Subcategory, p.Brand
