SELECT p.Name, avg(p.Price),
  (SELECT sum(r.ReturnQty) FROM Returns r JOIN Product q ON r.ProductKey = q.ProductKey WHERE q.Name IS NOT DISTINCT FROM p.Name)
FROM Product p GROUP BY p.Name
