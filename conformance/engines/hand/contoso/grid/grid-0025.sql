WITH c AS (SELECT p.CategoryKey, count(DISTINCT s.CustomerKey) + max(CASE WHEN s.CustomerKey IS NULL THEN 1 ELSE 0 END) AS b
           FROM Sales s JOIN Product p ON s.ProductKey = p.ProductKey GROUP BY p.CategoryKey)
SELECT p.CategoryKey, avg(p.Price), any_value(c.b)
FROM Product p LEFT JOIN c ON c.CategoryKey IS NOT DISTINCT FROM p.CategoryKey GROUP BY p.CategoryKey
