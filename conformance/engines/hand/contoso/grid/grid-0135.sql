SELECT p.Color, avg(p.Price), (SELECT sum(r.ReturnQty) FROM Returns r JOIN Product q ON r.ProductKey = q.ProductKey WHERE q.Color IS NOT DISTINCT FROM p.Color) FROM Product p GROUP BY p.Color
