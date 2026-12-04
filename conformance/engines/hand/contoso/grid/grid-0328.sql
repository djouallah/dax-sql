SELECT sum(r.ReturnQty) FROM Returns r WHERE r.ProductKey IN (SELECT ProductKey FROM Product WHERE ProductKey IS NOT NULL)
