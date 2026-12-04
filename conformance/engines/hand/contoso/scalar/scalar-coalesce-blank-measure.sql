-- COALESCE([Orders], 0.5) for the Helmet's sales: blank when it has none.
SELECT coalesce((SELECT nullif(count(*), 0) FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey WHERE p.Name = 'Helmet')::DOUBLE, 0.5)
