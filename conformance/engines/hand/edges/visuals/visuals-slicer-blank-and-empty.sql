-- the distinct Colors, the blank one (product 5's, and the blank row's: sales of a key no product
-- has) and the empty text kept apart, ordered: blank, empty text, then the rest by name
SELECT DISTINCT p.Color FROM Product AS p
UNION
SELECT NULL WHERE EXISTS (
  SELECT 1 FROM Sales AS s WHERE NOT EXISTS (SELECT 1 FROM Product AS p WHERE p.ProductKey = s.ProductKey)
)
ORDER BY Color IS NOT NULL, lower(Color)
