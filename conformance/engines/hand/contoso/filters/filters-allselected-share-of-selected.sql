-- Per selected color with sales: its share of the selected colors' sales.
WITH x AS (SELECT p.Color, s.Amount FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey WHERE p.Color IN ('Red', 'Blue'))
SELECT Color, sum(Amount) / (SELECT sum(Amount) FROM x) FROM x GROUP BY Color
