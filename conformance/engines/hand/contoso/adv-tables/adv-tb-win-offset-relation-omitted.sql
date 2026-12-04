WITH c AS (SELECT DISTINCT Color FROM Product UNION SELECT NULL),
a AS (SELECT p.Color, sum(s.Amount) AS s FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey GROUP BY p.Color),
v AS (SELECT c.Color, a.s FROM c LEFT JOIN a ON a.Color IS NOT DISTINCT FROM c.Color),
w AS (SELECT Color, s, lag(s) OVER (ORDER BY Color NULLS FIRST) AS prev FROM v)
SELECT Color, s, prev FROM w WHERE s IS NOT NULL OR prev IS NOT NULL ORDER BY Color NULLS FIRST
