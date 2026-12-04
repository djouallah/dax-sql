-- Colors kept to (Red, Blue, Green) that exist: sales, the selected colors' total, and per name
-- of the color the color's sales (the name filter restored to none).
WITH sel AS (SELECT DISTINCT Color FROM Product WHERE Color IN ('Red', 'Blue', 'Green')),
sc AS (SELECT p.Color, sum(s.Amount) AS v FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey GROUP BY p.Color),
nm AS (SELECT Color, count(DISTINCT Name) AS k FROM Product GROUP BY Color)
SELECT sel.Color, sc.v, (SELECT sum(v) FROM sc WHERE Color IN (SELECT Color FROM sel)), sc.v * nm.k
FROM sel LEFT JOIN sc USING (Color) LEFT JOIN nm USING (Color)
WHERE sc.v IS NOT NULL ORDER BY sel.Color
