-- Per selected color (Red, Blue): its share of the selected colors' sales.
WITH x AS (SELECT p.Color, s.Amount FROM Product p LEFT JOIN Sales s ON s.ProductKey = p.ProductKey WHERE p.Color IN ('Red', 'Blue'))
SELECT Color, sum(Amount) / (SELECT sum(Amount) FROM x) FROM x GROUP BY Color
