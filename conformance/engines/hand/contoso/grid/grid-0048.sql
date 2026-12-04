SELECT p.Name, sum(s.Amount) FROM Sales s JOIN Product p ON s.ProductKey = p.ProductKey WHERE p.CategoryKey IS NOT NULL GROUP BY p.Name
