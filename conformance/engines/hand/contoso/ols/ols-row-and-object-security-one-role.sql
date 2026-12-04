-- The role keeps Paris customers: their sales only, by city and product color.
SELECT c.City, p.Color, sum(s.Amount) AS s
FROM Sales s
JOIN Customer c ON c.CustomerKey = s.CustomerKey AND c.City = 'Paris'
LEFT JOIN Product p ON p.ProductKey = s.ProductKey
GROUP BY c.City, p.Color
HAVING sum(s.Amount) IS NOT NULL
ORDER BY c.City NULLS FIRST, p.Color NULLS FIRST
