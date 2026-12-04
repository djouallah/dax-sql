SELECT p.Color, sum(r.ReturnQty), count(DISTINCT p.ProductKey) FROM Returns r LEFT JOIN Product p ON r.ProductKey = p.ProductKey GROUP BY p.Color
