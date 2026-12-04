-- Per ship quarter, category and color: the sales.
SELECT d.Quarter, g.Category, p.Color, sum(s.Amount) AS m0
FROM Sales s JOIN "Date" d ON d."Date" = s.ShipDate JOIN Product p ON p.ProductKey = s.ProductKey
JOIN Category g ON g.CategoryKey = p.CategoryKey
GROUP BY d.Quarter, g.Category, p.Color
