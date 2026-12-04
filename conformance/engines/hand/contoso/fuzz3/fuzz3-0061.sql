-- SUMMARIZE's groups filter with their Sales rows (the expanded table: their order dates, products, customers):
-- Returns on those (date, product) pairs; the average price of the group's products.
WITH s AS (SELECT s.*, c.City, p.Color FROM Sales s LEFT JOIN Customer c ON c.CustomerKey = s.CustomerKey LEFT JOIN Product p ON p.ProductKey = s.ProductKey),
g AS (SELECT DISTINCT City, Color FROM s)
SELECT g.City, g.Color,
  (SELECT min(x.ReturnQty) FROM Returns x WHERE EXISTS (SELECT 1 FROM s WHERE s.City IS NOT DISTINCT FROM g.City AND s.Color IS NOT DISTINCT FROM g.Color
     AND s.OrderDate = x."Date" AND s.ProductKey = x.ProductKey)),
  (SELECT avg(Price) FROM Product p WHERE p.ProductKey IN (SELECT ProductKey FROM s WHERE s.City IS NOT DISTINCT FROM g.City AND s.Color IS NOT DISTINCT FROM g.Color))
FROM g
