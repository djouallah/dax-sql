SELECT p.SubcategoryKey, SUM(s.Quantity) AS v FROM Sales s JOIN Product p ON s.ProductKey = p.ProductKey WHERE p.ProductKey IS NOT NULL GROUP BY p.SubcategoryKey
