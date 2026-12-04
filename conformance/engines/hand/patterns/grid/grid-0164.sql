SELECT p.SubcategoryKey, COUNT(DISTINCT s.ProductKey) AS v FROM Sales s LEFT JOIN Product p ON s.ProductKey = p.ProductKey GROUP BY p.SubcategoryKey
