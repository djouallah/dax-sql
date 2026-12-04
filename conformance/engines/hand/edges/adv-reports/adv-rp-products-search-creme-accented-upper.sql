-- product names containing "CRÈME", case-insensitive, accent-sensitive, their sales
SELECT p.Product, SUM(s.Quantity * s."Unit Price") AS amt
FROM Sales AS s JOIN Product AS p ON p.ProductKey = s.ProductKey
WHERE lower(p.Product) LIKE '%' || lower('CRÈME') || '%'
GROUP BY p.Product
ORDER BY p.Product COLLATE en_us NULLS FIRST
