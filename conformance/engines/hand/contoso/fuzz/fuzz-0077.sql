-- Per price with sales: largest quantity less largest amount; the four lowest (ties kept).
WITH r AS (SELECT p.Price, max(s.Qty) - max(s.Amount) AS m0 FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey GROUP BY p.Price)
SELECT Price, m0 FROM r QUALIFY rank() OVER (ORDER BY m0) <= 4
