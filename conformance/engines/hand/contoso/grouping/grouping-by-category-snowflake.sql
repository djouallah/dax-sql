-- Sales by category through Product; unmatched keys fall in the blank row; blank sums dropped.
SELECT c.Category, sum(s.Amount) AS s
FROM Sales s LEFT JOIN Product p ON p.ProductKey = s.ProductKey
LEFT JOIN Category c ON c.CategoryKey = p.CategoryKey
GROUP BY c.Category HAVING sum(s.Amount) IS NOT NULL
