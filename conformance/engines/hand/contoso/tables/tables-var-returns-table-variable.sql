SELECT (SELECT count(*) FROM Product WHERE Price > 100) AS n,
       (SELECT sum(s.Amount) FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
        WHERE p.Color = 'Red') AS s
