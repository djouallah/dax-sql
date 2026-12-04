SELECT p.Color, r.ReturnQty, sum(r.ReturnQty) FROM Returns r JOIN Product p ON r.ProductKey = p.ProductKey GROUP BY p.Color, r.ReturnQty
