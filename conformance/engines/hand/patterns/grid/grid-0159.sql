SELECT p.SubcategoryKey, COUNT(DISTINCT s."Order Number") AS v FROM Sales s LEFT JOIN Product p ON s.ProductKey = p.ProductKey GROUP BY p.SubcategoryKey
