-- Per city: its red sales over all red sales; cities with no red sales dropped.
WITH x AS (SELECT k.City, s.Amount FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
           JOIN Customer k ON k.CustomerKey = s.CustomerKey WHERE p.Color = 'Red')
SELECT City, sum(Amount) / (SELECT sum(Amount) FROM x) FROM x GROUP BY City
