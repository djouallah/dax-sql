SELECT p.SubcategoryKey, COUNT(DISTINCT s.CustomerKey) AS v FROM Sales s LEFT JOIN Product p ON s.ProductKey = p.ProductKey WHERE NOT (COALESCE(p.ProductKey, 0) = 37) GROUP BY p.SubcategoryKey
