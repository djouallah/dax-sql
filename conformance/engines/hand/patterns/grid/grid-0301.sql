SELECT c.Subcategory, COUNT(*) AS v
FROM Inventory AS f
JOIN Product AS b ON f.ProductKey = b.ProductKey
JOIN Subcategory AS c ON b.SubcategoryKey = c.SubcategoryKey
WHERE b.ProductKey IS NOT NULL AND c.SubcategoryKey IS NOT NULL
GROUP BY c.Subcategory
