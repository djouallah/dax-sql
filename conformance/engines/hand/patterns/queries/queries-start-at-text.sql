-- Sales by product, from the first product at or after "R" (text compared without case).
SELECT p.Product, sum(s.Quantity * s."Net Price")
FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
WHERE lower(p.Product) >= 'r'
GROUP BY p.Product ORDER BY lower(p.Product)
