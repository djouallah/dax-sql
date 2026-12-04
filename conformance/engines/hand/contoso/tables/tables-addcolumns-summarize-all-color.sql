-- Per color sold (Sales' products), its sales and, with the color filter removed, all sales.
SELECT p.Color, sum(s.Amount), (SELECT sum(Amount) FROM Sales)
FROM Sales s LEFT JOIN Product p ON p.ProductKey = s.ProductKey
GROUP BY p.Color
