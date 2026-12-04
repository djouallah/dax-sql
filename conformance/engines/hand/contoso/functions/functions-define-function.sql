-- Each category's sales and its sales times 1.1 (the function's body); categories with no sales dropped.
SELECT c.Category, sum(s.Amount) AS sales, sum(s.Amount) * (1 + 0.1) AS with_tax
FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey JOIN Category c ON c.CategoryKey = p.CategoryKey
GROUP BY c.Category
ORDER BY c.Category
