-- TREATAS matches the colors case-insensitively. By color and name: sales and product count.
WITH t(c) AS (VALUES ('red'), ('RED'), ('bLUE')),
p AS (SELECT * FROM Product WHERE lower(Color) IN (SELECT lower(c) FROM t)),
k AS (SELECT DISTINCT Color, Name FROM p),
g AS (SELECT k.Color, k.Name,
        (SELECT sum(s.Amount) FROM Sales s JOIN p ON p.ProductKey = s.ProductKey WHERE p.Color = k.Color AND p.Name = k.Name) AS s,
        (SELECT nullif(count(*), 0) FROM p WHERE p.Color = k.Color AND p.Name = k.Name) AS n
      FROM k)
SELECT * FROM g WHERE s IS NOT NULL OR n IS NOT NULL ORDER BY Color, Name
