-- Two roles: a Sales row is visible when either role keeps it.
SELECT sum(s.Amount) AS s
FROM Sales s
WHERE s.CustomerKey IN (SELECT CustomerKey FROM Customer WHERE City = 'Paris')
   OR s.ProductKey IN (SELECT ProductKey FROM Product WHERE Color = 'Red')
