SELECT p.Color, r.Date, sum(r.ReturnQty) FROM Returns r LEFT JOIN Product p ON r.ProductKey = p.ProductKey GROUP BY p.Color, r.Date
