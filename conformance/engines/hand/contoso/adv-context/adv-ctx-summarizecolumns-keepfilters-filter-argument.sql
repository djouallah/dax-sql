-- Replaced: the colors Red, Black; Kept: Red, Black within Red, Blue. Joined on the color.
WITH f AS (SELECT s.Amount, p.Color FROM Sales s LEFT JOIN Product p ON p.ProductKey = s.ProductKey),
r AS (SELECT Color, (SELECT sum(Amount) FROM f WHERE f.Color = v.Color) AS a
      FROM (SELECT DISTINCT Color FROM Product WHERE Color IN ('Red', 'Black')) v),
k AS (SELECT Color, (SELECT sum(Amount) FROM f WHERE f.Color = v.Color) AS a
      FROM (SELECT DISTINCT Color FROM Product WHERE Color IN ('Red', 'Black') AND Color IN ('Red', 'Blue')) v)
SELECT r.Color, r.a, k.a FROM (SELECT * FROM r WHERE a IS NOT NULL) r
LEFT JOIN (SELECT * FROM k WHERE a IS NOT NULL) k ON k.Color = r.Color
ORDER BY r.Color
