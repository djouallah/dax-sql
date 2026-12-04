-- Outside: the total once per color (with Product's blank row); Inside: each color's sales; shares of the total.
WITH f AS (SELECT s.Amount, p.Color FROM Sales s LEFT JOIN Product p ON p.ProductKey = s.ProductKey),
cols AS (SELECT Color FROM Product UNION SELECT NULL),
pc AS (SELECT cols.Color, (SELECT sum(Amount) FROM f WHERE f.Color IS NOT DISTINCT FROM cols.Color) AS a FROM cols)
SELECT (SELECT count(*) FROM cols) * (SELECT sum(Amount) FROM f),
       (SELECT sum(a) FROM pc),
       (SELECT sum(a / (SELECT sum(Amount) FROM f)) FROM pc)
