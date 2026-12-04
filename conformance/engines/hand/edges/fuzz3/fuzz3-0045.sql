-- Weekend x Color of the sales (an unmatched product key: the blank row, one blank with the product
-- of no color; the empty text apart)
SELECT d.Weekend, p.Color, min(s.Quantity)
FROM Sales s JOIN "Date" d ON d."Date" = s."Order Date" LEFT JOIN Product p ON p.ProductKey = s.ProductKey
GROUP BY d.Weekend, p.Color
HAVING min(s.Quantity) IS NOT NULL
