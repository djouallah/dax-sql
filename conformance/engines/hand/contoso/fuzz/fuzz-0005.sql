-- Every name and color of Product (its blank row's included) with its order count, 0 when none.
WITH g AS (SELECT DISTINCT Name, Color FROM Product UNION SELECT NULL, NULL)
SELECT g.Name, g.Color,
       coalesce((SELECT count(*) FROM Sales s
                 WHERE (SELECT p.ProductKey FROM Product p WHERE p.ProductKey = s.ProductKey) IN
                       (SELECT p.ProductKey FROM Product p WHERE p.Name = g.Name AND p.Color = g.Color)
                    OR (g.Name IS NULL AND NOT EXISTS (SELECT 1 FROM Product p WHERE p.ProductKey = s.ProductKey))), 0)
FROM g
