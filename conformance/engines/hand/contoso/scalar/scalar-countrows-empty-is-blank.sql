-- [Orders] for green products: no rows, blank.
SELECT nullif(count(*), 0) FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey WHERE p.Color = 'Green'
