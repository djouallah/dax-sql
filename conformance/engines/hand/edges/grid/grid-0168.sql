SELECT p.Brand, s."Line Number", SUM(s.Quantity * s."Unit Price") AS v
FROM Sales AS s LEFT JOIN Product AS p ON s.ProductKey = p.ProductKey
GROUP BY p.Brand, s."Line Number"
