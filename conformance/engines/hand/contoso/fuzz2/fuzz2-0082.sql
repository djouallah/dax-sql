-- Per price: its returns over its product count (every category); the lowest two.
WITH pr AS (SELECT DISTINCT Price FROM Product),
r AS (SELECT pr.Price,
        (SELECT sum(x.ReturnQty) FROM Returns x JOIN Product p ON p.ProductKey = x.ProductKey WHERE p.Price = pr.Price) AS num,
        (SELECT count(*) FROM Product p WHERE p.Price = pr.Price) AS den FROM pr),
k AS (SELECT Price, CASE WHEN den <> 0 THEN num / den END AS m0 FROM r)
SELECT Price, m0 FROM k WHERE m0 IS NOT NULL QUALIFY rank() OVER (ORDER BY m0 ASC) <= 2
