-- Product names with sales, their quantity and returns; quantity over 1; the top 4 by sales;
-- sales per unit over 10.
WITH s AS (SELECT p.Name, sum(f.Amount) AS s, sum(f.Qty) AS q FROM Sales f JOIN Product p ON p.ProductKey = f.ProductKey GROUP BY p.Name),
     r AS (SELECT p.Name, sum(x.ReturnQty) AS r FROM Returns x JOIN Product p ON p.ProductKey = x.ProductKey GROUP BY p.Name),
     a AS (SELECT s.Name, s.s, s.q, r.r, rank() OVER (ORDER BY s.s DESC) AS rk
           FROM s LEFT JOIN r ON r.Name = s.Name WHERE s.s IS NOT NULL AND s.q > 1)
SELECT Name, s / q, r FROM a WHERE rk <= 4 AND s / q > 10
ORDER BY Name
