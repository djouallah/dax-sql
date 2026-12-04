-- Per price: the most products sold (products of that price with sales) by one customer; the 3 lowest (ties kept).
WITH prices AS (SELECT DISTINCT Price FROM Product UNION ALL SELECT NULL),
r AS (SELECT pr.Price,
  (SELECT max(n) FROM (SELECT s.CustomerKey, count(DISTINCT p.ProductKey) AS n FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
     WHERE p.Price = pr.Price GROUP BY s.CustomerKey HAVING sum(s.Amount) > 0)) AS m0
  FROM prices pr)
SELECT * FROM r WHERE m0 IS NOT NULL QUALIFY rank() OVER (ORDER BY m0 ASC) <= 3
