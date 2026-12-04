SELECT p.Name,
  (SELECT sum(r.ReturnQty) FROM Returns r JOIN Product q ON r.ProductKey = q.ProductKey WHERE q.Name IS NOT DISTINCT FROM p.Name),
  (SELECT sum(s.Qty) FROM Sales s JOIN Product q ON s.ProductKey = q.ProductKey WHERE q.Name IS NOT DISTINCT FROM p.Name)
FROM (SELECT DISTINCT Name FROM Product) p
