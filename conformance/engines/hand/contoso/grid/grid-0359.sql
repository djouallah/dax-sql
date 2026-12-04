SELECT p.Color, sum(r.ReturnQty) FROM Returns r JOIN Product p ON r.ProductKey = p.ProductKey WHERE p.Color = 'Red' GROUP BY p.Color
