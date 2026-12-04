-- Per Sales row: its product's color, one customer, its category, the returns of its product on its order date.
SELECT s.*, coalesce(p.Color, 'many'),
  (SELECT nullif(count(*), 0) FROM Customer c WHERE c.CustomerKey = s.CustomerKey),
  coalesce(c.Category, 'many'),
  (SELECT sum(ReturnQty) FROM Returns r WHERE r.ProductKey = s.ProductKey AND r.Date = s.OrderDate)
FROM Sales s LEFT JOIN Product p ON p.ProductKey = s.ProductKey LEFT JOIN Category c ON c.CategoryKey = p.CategoryKey
ORDER BY s.OrderDate
