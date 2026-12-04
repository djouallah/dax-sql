-- Customer cities with Contoso sales (Product filters Sales, Sales filters Customer both ways); the
-- sales of a key no customer has fall in the blank city, with the customers whose city is missing
SELECT c.City, COUNT(*) AS n
FROM Sales AS s
JOIN Product AS p ON p.ProductKey = s.ProductKey AND p.Brand = 'Contoso'
LEFT JOIN Customer AS c ON c.CustomerKey = s.CustomerKey
GROUP BY c.City
ORDER BY c.City COLLATE en_us NULLS FIRST
