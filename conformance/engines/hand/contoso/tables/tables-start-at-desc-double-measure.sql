-- Sales + 0.5 per color of ALL(Product[Color]) (blank + 0.5 is never blank: every color, the blank row's too), descending from 1600.5.
WITH colors AS (SELECT DISTINCT Color FROM Product UNION SELECT NULL),
     a AS (SELECT p.Color, sum(s.Amount) AS s FROM Sales s LEFT JOIN Product p ON p.ProductKey = s.ProductKey GROUP BY p.Color),
     t AS (SELECT c.Color, coalesce(a.s, 0)::DOUBLE + 0.5 AS s FROM colors c LEFT JOIN a ON a.Color IS NOT DISTINCT FROM c.Color)
SELECT Color, s FROM t WHERE s <= 1600.5 ORDER BY s DESC
