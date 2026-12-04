SELECT s.ShipDate, count(DISTINCT p.ProductKey) FROM Sales s JOIN Product p ON s.ProductKey = p.ProductKey GROUP BY s.ShipDate
