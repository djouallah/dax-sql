-- Sales Amount and Product Count by color; Sales whose product is missing land on the blank color.
WITH colors AS (SELECT DISTINCT Color FROM Product UNION SELECT NULL),
s AS (SELECT p.Color, sum(s.Amount) AS a FROM Sales s LEFT JOIN Product p ON p.ProductKey = s.ProductKey GROUP BY p.Color),
n AS (SELECT Color, count(*) AS n FROM Product GROUP BY Color)
SELECT c.Color, s.a, n.n
FROM colors c LEFT JOIN s ON s.Color IS NOT DISTINCT FROM c.Color LEFT JOIN n ON n.Color IS NOT DISTINCT FROM c.Color
WHERE s.a IS NOT NULL OR n.n IS NOT NULL
ORDER BY c.Color NULLS FIRST
