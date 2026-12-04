-- Per price: the average return; the 4 lowest (ties kept).
WITH r AS (SELECT p.Price, avg(x.ReturnQty) AS m0 FROM Returns x JOIN Product p ON p.ProductKey = x.ProductKey GROUP BY p.Price)
SELECT * FROM r QUALIFY rank() OVER (ORDER BY m0 ASC) <= 4
