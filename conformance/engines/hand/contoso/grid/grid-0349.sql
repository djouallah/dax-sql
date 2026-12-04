SELECT p.Name, sum(r.ReturnQty) FROM Returns r LEFT JOIN Product p ON r.ProductKey = p.ProductKey WHERE coalesce(p.Name, '') <> 'Jersey' GROUP BY p.Name
