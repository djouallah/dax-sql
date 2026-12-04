-- EVALUATEANDLOG passes its value through: each category's sales; categories with no sales dropped.
SELECT c.Category, sum(s.Amount) AS sales
FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey JOIN Category c ON c.CategoryKey = p.CategoryKey
GROUP BY c.Category
ORDER BY c.Category
