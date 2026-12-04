SELECT p.Name, c.Category FROM Product p JOIN Category c ON c.CategoryKey = p.CategoryKey
ORDER BY p.Name
