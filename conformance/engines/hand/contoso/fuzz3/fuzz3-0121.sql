-- Scale's items by color: SUM is not a measure, the items leave it alone; blank colors dropped.
WITH s AS (SELECT * FROM (VALUES ('x2', 0), ('plus1', 1)) t(Scale, Ordinal)),
c AS (SELECT p.Color, sum(r.ReturnQty) AS m0 FROM Returns r JOIN Product p ON p.ProductKey = r.ProductKey GROUP BY p.Color)
SELECT s.Scale, c.Color, c.m0 FROM s, c WHERE c.m0 IS NOT NULL
