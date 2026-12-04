SELECT c.Category, sum(s.Qty) AS q
FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey JOIN Category c ON c.CategoryKey = p.CategoryKey
GROUP BY c.Category ORDER BY q DESC, c.Category
