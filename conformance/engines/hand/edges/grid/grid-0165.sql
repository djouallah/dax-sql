-- Sales rows whose ProductKey matches no product belong to Product's blank row (blank Brand)
SELECT p.Brand, SUM(s.Quantity * s."Unit Price") AS v
FROM Sales AS s LEFT JOIN Product AS p ON s.ProductKey = p.ProductKey
GROUP BY p.Brand
