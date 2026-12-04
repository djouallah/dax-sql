SELECT p.Color, sum(r.ReturnQty) FROM Returns r LEFT JOIN Product p ON r.ProductKey = p.ProductKey WHERE coalesce(r.ReturnQty, 0) <> 1 GROUP BY p.Color
