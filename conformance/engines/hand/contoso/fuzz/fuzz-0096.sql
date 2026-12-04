-- Twice the largest return plus the smallest, rounded; the largest return rate of a price.
WITH pr AS (SELECT DISTINCT Price FROM Product),
     rr AS (SELECT pr.Price,
              (SELECT sum(r.ReturnQty) FROM Returns r JOIN Product p ON p.ProductKey = r.ProductKey WHERE p.Price = pr.Price) AS ret,
              (SELECT sum(s.Qty) FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey WHERE p.Price = pr.Price) AS qty
            FROM pr)
SELECT round((SELECT max(ReturnQty) FROM Returns) * 2 + (SELECT min(ReturnQty) FROM Returns), 2) AS m0,
       (SELECT max(CASE WHEN qty <> 0 THEN ret / qty END) FROM rr) AS m1
