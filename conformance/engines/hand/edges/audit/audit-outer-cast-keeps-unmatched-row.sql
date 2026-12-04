-- GENERATEALL: each x with its product's weight, or a blank when no product matches; kept when the
-- weight (blank as 0) converts to "0", i.e. is zero.
SELECT v.x, p.Weight
FROM (VALUES (1), (2), (99)) v(x) LEFT JOIN Product p ON p.ProductKey = v.x
WHERE coalesce(p.Weight, 0) = 0
ORDER BY v.x
