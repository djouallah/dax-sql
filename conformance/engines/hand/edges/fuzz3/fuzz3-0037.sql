-- by Product[Brand]: a sale of a product key matching no product goes to the blank row (one blank
-- with the product of no brand)
SELECT p.Brand, max(s.Quantity), sum(s.Quantity * s."Unit Price") * 2 + sum(s."Unit Price")
FROM Sales s LEFT JOIN Product p ON p.ProductKey = s.ProductKey
GROUP BY p.Brand
HAVING max(s.Quantity) IS NOT NULL OR sum(s.Quantity * s."Unit Price") * 2 + sum(s."Unit Price") IS NOT NULL
