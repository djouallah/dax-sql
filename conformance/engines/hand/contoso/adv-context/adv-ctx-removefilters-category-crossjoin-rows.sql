-- Categories (with the blank row) crossed with colors (with Product's blank row): each color's sales
-- in every category, where not blank.
WITH c AS (SELECT Category FROM Category UNION ALL SELECT NULL),
k AS (SELECT DISTINCT Color FROM Product UNION SELECT NULL),
s AS (SELECT p.Color, s.Amount FROM Sales s LEFT JOIN Product p ON p.ProductKey = s.ProductKey),
m AS (SELECT c.Category, k.Color, (SELECT SUM(Amount) FROM s WHERE s.Color IS NOT DISTINCT FROM k.Color) AS a FROM c, k)
SELECT * FROM m WHERE a IS NOT NULL ORDER BY Category NULLS FIRST, Color NULLS FIRST
