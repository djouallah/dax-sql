-- Segment = Wholesale filters Sales; Sales does not filter Product. Per Brand (sales of no product:
-- the blank Brand), the count of Wholesale sales, brands with none dropped; then every Brand of
-- Product (the customer filter does not reach it), product 15's blank among them
SELECT p.Brand, COUNT(*) AS n
FROM Sales AS s
JOIN Customer AS c ON c.CustomerKey = s.CustomerKey
LEFT JOIN Product AS p ON p.ProductKey = s.ProductKey
WHERE c.Segment = 'Wholesale'
GROUP BY p.Brand
ORDER BY p.Brand IS NOT NULL, lower(p.Brand);
SELECT DISTINCT Brand FROM Product
ORDER BY Brand IS NOT NULL, lower(Brand)
