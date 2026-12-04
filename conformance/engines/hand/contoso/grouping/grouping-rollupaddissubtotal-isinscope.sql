-- Each color of Product (and its blank row; Level is never blank so every color is kept) and the
-- total row.
WITH f AS (SELECT p.Color, s.Amount FROM Sales s LEFT JOIN Product p ON p.ProductKey = s.ProductKey),
co AS (SELECT DISTINCT Color FROM Product UNION SELECT NULL)
SELECT co.Color, false AS IsTotal, (SELECT sum(Amount) FROM f WHERE f.Color IS NOT DISTINCT FROM co.Color) AS s, 'color' AS lvl FROM co
UNION ALL
SELECT NULL, true, (SELECT sum(Amount) FROM f), 'total'
