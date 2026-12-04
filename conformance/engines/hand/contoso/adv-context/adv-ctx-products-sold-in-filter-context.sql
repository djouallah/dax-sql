-- Per city (with Customer's blank row): products with sales there, sales rows over 100 there, and
-- the best customer's sales there.
WITH k AS (SELECT DISTINCT City FROM Customer UNION SELECT NULL),
r AS (SELECT s.*, c.City FROM Sales s LEFT JOIN Customer c ON c.CustomerKey = s.CustomerKey),
m AS (
  SELECT k.City,
    (SELECT NULLIF(COUNT(*), 0) FROM Product p WHERE (SELECT SUM(Amount) FROM r WHERE r.ProductKey = p.ProductKey AND r.City IS NOT DISTINCT FROM k.City) > 0) AS sold,
    (SELECT NULLIF(COUNT(*), 0) FROM r WHERE r.City IS NOT DISTINCT FROM k.City AND Amount > 100) AS big,
    (SELECT MAX(a) FROM (SELECT SUM(Amount) AS a FROM r WHERE r.City IS NOT DISTINCT FROM k.City GROUP BY CustomerKey)) AS best
  FROM k)
SELECT * FROM m WHERE COALESCE(sold, big, best) IS NOT NULL ORDER BY City NULLS FIRST
