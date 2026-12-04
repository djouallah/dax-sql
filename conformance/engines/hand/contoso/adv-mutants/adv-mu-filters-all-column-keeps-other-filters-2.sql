-- Color = Red. s: color filter removed; t: FILTER(Product) under the red filter brings it back
-- (red products under 100); u: FILTER(ALL(Product)) replaces it (any product under 100).
SELECT (SELECT sum(s.Amount) FROM Sales s),
       (SELECT sum(s.Amount) FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey WHERE p.Color = 'Red' AND p.Price < 100),
       (SELECT sum(s.Amount) FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey WHERE p.Price < 100)
