-- Per product with sales: its sales, the share of all sales made by products selling at least as much,
-- and its class (A up to 70%, B up to 90%, else C).
WITH ps AS (SELECT p.Product, sum(s.Quantity * s."Net Price") AS s
            FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey GROUP BY ALL),
c AS (SELECT Product, s, (SELECT sum(b.s) FROM ps b WHERE b.s >= a.s) / (SELECT sum(s) FROM ps) AS pct FROM ps a)
SELECT Product, s, pct, CASE WHEN pct <= 0.7 THEN 'A' WHEN pct <= 0.9 THEN 'B' ELSE 'C' END
FROM c ORDER BY s DESC, Product
