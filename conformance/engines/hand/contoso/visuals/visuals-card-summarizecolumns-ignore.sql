-- Sales of the Bikes category.
SELECT sum(s.Amount)
FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey JOIN Category c ON c.CategoryKey = p.CategoryKey
WHERE c.Category = 'Bikes'
