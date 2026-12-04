SELECT r.ProductKey, count(DISTINCT p.ProductKey) FROM Returns r JOIN Product p ON r.ProductKey = p.ProductKey GROUP BY r.ProductKey
