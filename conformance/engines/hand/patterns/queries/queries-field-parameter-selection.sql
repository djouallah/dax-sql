-- The Margin metric selected: 2023 margin (sales less cost) by category.
SELECT c.Category, sum(s.Quantity * s."Net Price") - sum(s.Quantity * s."Unit Cost")
FROM Sales s JOIN "Date" d ON d.Date = s."Order Date" JOIN Product p ON p.ProductKey = s.ProductKey
JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey JOIN Category c ON c.CategoryKey = sc.CategoryKey
WHERE d.Year = 2023
GROUP BY ALL
ORDER BY c.Category
