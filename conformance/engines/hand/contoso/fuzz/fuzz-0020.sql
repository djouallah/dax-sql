-- Distinct customers; red sales (the largest return is over 1, no year in scope).
SELECT (SELECT count(DISTINCT Customer) FROM Customer),
       CASE WHEN (SELECT max(ReturnQty) FROM Returns) > 1
            THEN (SELECT sum(s.Amount) FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey WHERE p.Color = 'Red')
            ELSE (SELECT sum(s.Amount) FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey WHERE p.Color = 'Red'
                  AND s.OrderDate BETWEEN DATE '2024-03-28' AND DATE '2024-05-01') END
