-- ALL(Color) drops the color filter, the name filter stays: the sales of Jersey.
SELECT (SELECT sum(s.Amount) FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey WHERE p.Name = 'Jersey')
