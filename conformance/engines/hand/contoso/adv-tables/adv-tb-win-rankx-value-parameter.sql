WITH n AS (SELECT DISTINCT Name FROM Product UNION SELECT NULL),
a AS (SELECT p.Name, sum(s.Amount) AS s FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey GROUP BY p.Name),
v AS (SELECT n.Name, coalesce(a.s, 0) AS s FROM n LEFT JOIN a ON a.Name IS NOT DISTINCT FROM n.Name)
SELECT 1 + count(*) FILTER (WHERE s > 1000), 1 + count(*) FILTER (WHERE s > 1600), 1 + count(DISTINCT s) FILTER (WHERE s > 1600),
  1 + count(*) FILTER (WHERE s < 0), 1 + count(*) FILTER (WHERE s > 9999) FROM v
