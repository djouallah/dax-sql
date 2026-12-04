-- the blank row of Product is in VALUES/ALL; blank values rank as 0
WITH n AS (SELECT DISTINCT Name FROM Product UNION SELECT NULL),
c AS (SELECT Name, max(CategoryKey) AS ck FROM Product GROUP BY Name),
q AS (SELECT p.Name, sum(s.Qty) AS qty FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey GROUP BY p.Name),
v AS (SELECT n.Name, coalesce(c.ck, 0) AS ck, coalesce(q.qty, 0) AS qty FROM n LEFT JOIN c ON c.Name = n.Name LEFT JOIN q ON q.Name = n.Name)
SELECT Name, rank() OVER (ORDER BY ck DESC), dense_rank() OVER (ORDER BY ck ASC), rank() OVER (ORDER BY qty DESC),
  1 + (SELECT count(*) FROM v v2 WHERE v2.qty > 4)
FROM v ORDER BY Name NULLS FIRST
