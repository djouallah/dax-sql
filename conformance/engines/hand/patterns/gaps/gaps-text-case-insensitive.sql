-- Sales of the categories Bikes and Clothing, matched without regard to case.
SELECT c.Category, sum(s.Quantity * s."Net Price")
FROM Sales s
JOIN Product p ON p.ProductKey = s.ProductKey
JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey
JOIN Category c ON c.CategoryKey = sc.CategoryKey
WHERE lower(c.Category) = 'bikes' OR lower(c.Category) IN ('clothing')
GROUP BY c.Category
