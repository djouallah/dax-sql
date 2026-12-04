SELECT p.Name, sum(r.ReturnQty) FROM Returns r LEFT JOIN Product p ON r.ProductKey = p.ProductKey WHERE r.ProductKey IS NOT NULL GROUP BY p.Name
