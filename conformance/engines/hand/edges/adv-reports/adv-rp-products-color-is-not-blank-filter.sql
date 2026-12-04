-- sales and lines per Brand of the products whose Color is not blank (empty text is not blank; the
-- blank row is out)
SELECT p.Brand, SUM(s.Quantity * s."Unit Price") AS amt, COUNT(*) AS lines
FROM Sales AS s JOIN Product AS p ON p.ProductKey = s.ProductKey
WHERE p.Color IS NOT NULL
GROUP BY p.Brand
ORDER BY amt DESC NULLS LAST, Brand COLLATE en_us NULLS FIRST
