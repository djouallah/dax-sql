-- Products (with Product's blank row, a Direct Lake one-side table) grouped by ABC class: count and sales;
-- products without sales have no class.
WITH pr AS (SELECT DISTINCT Product FROM Product UNION ALL SELECT NULL),
ps AS (SELECT p.Product, sum(s.Quantity * s."Net Price") AS s
       FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey GROUP BY ALL),
c AS (SELECT Product, s, (SELECT sum(b.s) FROM ps b WHERE b.s >= a.s) / (SELECT sum(s) FROM ps) AS pct FROM ps a),
k AS (SELECT pr.Product, c.s, CASE WHEN c.pct IS NULL THEN NULL WHEN c.pct <= 0.7 THEN 'A' WHEN c.pct <= 0.9 THEN 'B' ELSE 'C' END AS cls
      FROM pr LEFT JOIN c ON c.Product = pr.Product)
SELECT cls, count(*), sum(s) FROM k GROUP BY cls
