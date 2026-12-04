-- the blank Product row (unmatched keys) and blank product names are not 'Ångström Gauge', so kept
SELECT p.Brand, SUM(s.Quantity * s."Unit Price") AS v
FROM Sales AS s LEFT JOIN Product AS p ON s.ProductKey = p.ProductKey
WHERE p.Product IS NULL OR lower(p.Product) <> lower('Ångström Gauge')
GROUP BY p.Brand
