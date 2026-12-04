SELECT p.Color, sum(r.ReturnQty) FROM Returns r LEFT JOIN Product p ON r.ProductKey = p.ProductKey GROUP BY p.Color
