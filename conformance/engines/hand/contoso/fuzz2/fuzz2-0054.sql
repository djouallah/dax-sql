-- Per price: the larger of its smallest amount and its product count; the top one.
WITH pr AS (SELECT DISTINCT Price FROM Product),
r AS (SELECT pr.Price,
        greatest(abs((SELECT min(s.Amount) FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey WHERE p.Price = pr.Price)),
                 (SELECT nullif(count(*), 0) FROM Product p WHERE p.Price = pr.Price)) AS m0
      FROM pr)
SELECT Price, m0 FROM r WHERE m0 IS NOT NULL QUALIFY rank() OVER (ORDER BY m0 DESC) <= 1
