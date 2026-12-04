-- the average price of the products sold with each Qty, each product once
WITH d AS (SELECT DISTINCT s.Qty, p.ProductKey, p.Price FROM Sales s JOIN Product p ON s.ProductKey = p.ProductKey)
SELECT Qty, avg(Price) FROM d GROUP BY Qty
