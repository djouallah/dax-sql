-- the average price of the products sold on each ship date, each product once
WITH d AS (SELECT DISTINCT s.ShipDate, p.ProductKey, p.Price FROM Sales s JOIN Product p ON s.ProductKey = p.ProductKey)
SELECT ShipDate, avg(Price) FROM d GROUP BY ShipDate
