-- Role RedOnly: sales of red products only. Current: All Sales, Orders, Products Sold; Tenfold: each
-- becomes ten times Sales Amount.
WITH rs AS (SELECT s.* FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey AND p.Color = 'Red'),
v AS (SELECT (SELECT sum(Amount) FROM rs) AS sa, (SELECT count(*) FROM rs) AS n,
        (SELECT count(*) FROM Product p WHERE p.Color = 'Red' AND (SELECT sum(Amount) FROM rs WHERE rs.ProductKey = p.ProductKey) > 0) AS ps)
SELECT 'Current', 0, sa, nullif(n, 0), nullif(ps, 0) FROM v
UNION ALL SELECT 'Tenfold', 5, sa * 10, sa * 10, sa * 10 FROM v
ORDER BY 2
