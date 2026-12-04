SELECT p.Color, sum(r.ReturnQty) FROM Returns r JOIN Product p ON r.ProductKey = p.ProductKey WHERE p.ProductKey IN (5, 5) GROUP BY p.Color
