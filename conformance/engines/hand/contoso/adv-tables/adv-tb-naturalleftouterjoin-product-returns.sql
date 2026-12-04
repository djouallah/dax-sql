SELECT p.Name, r.ReturnQty FROM Product p LEFT JOIN Returns r ON r.ProductKey = p.ProductKey
ORDER BY p.Name
