-- Cities with bike sales in 2022.
SELECT DISTINCT k.City
FROM Sales s JOIN "Date" d ON d.Date = s."Order Date" JOIN Customer k ON k.CustomerKey = s.CustomerKey
JOIN Product p ON p.ProductKey = s.ProductKey JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey
JOIN Category c ON c.CategoryKey = sc.CategoryKey
WHERE d.Year = 2022 AND c.Category = 'Bikes'
ORDER BY 1
