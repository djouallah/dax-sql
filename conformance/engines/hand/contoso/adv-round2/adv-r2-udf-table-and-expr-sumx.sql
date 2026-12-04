-- Line value, each product's sales summed, each product's largest sale summed.
SELECT (SELECT sum(s.Qty * p.Price) FROM Sales s LEFT JOIN Product p USING (ProductKey)),
       (SELECT sum(v) FROM (SELECT sum(s.Amount) AS v FROM Product p JOIN Sales s USING (ProductKey) GROUP BY p.ProductKey)),
       (SELECT sum(v) FROM (SELECT max(s.Amount) AS v FROM Product p JOIN Sales s USING (ProductKey) GROUP BY p.ProductKey))
