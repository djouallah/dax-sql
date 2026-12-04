SELECT p.Color, sum(r.ReturnQty) FROM Returns r JOIN Product p ON r.ProductKey = p.ProductKey WHERE coalesce(r.ProductKey, 0) < 2 GROUP BY p.Color
