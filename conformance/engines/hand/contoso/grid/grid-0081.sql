SELECT p.Color, count(*) AS a, (SELECT nullif(count(*),0) FROM Sales s JOIN Product p2 ON s.ProductKey = p2.ProductKey WHERE p2.Color = p.Color) AS b FROM Product p GROUP BY p.Color
