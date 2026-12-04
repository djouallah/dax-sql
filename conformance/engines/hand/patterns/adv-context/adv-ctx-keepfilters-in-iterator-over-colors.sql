-- Kept: only Red survives the intersection. Iterated Kept: VALUES(Color) is taken in the outer
-- context (Red, Blue). Iterated: each color replaces the outer filter: every color.
WITH s AS (SELECT p.Color, sa.Quantity * sa."Net Price" AS a FROM Sales sa JOIN Product p ON p.ProductKey = sa.ProductKey)
SELECT
  (SELECT sum(a) FROM s WHERE Color = 'Red'),
  (SELECT sum(a) FROM s WHERE Color IN ('Red', 'Blue')),
  (SELECT sum(a) FROM s),
  (SELECT sum(a) FROM s WHERE Color IN ('Red', 'Blue'))
