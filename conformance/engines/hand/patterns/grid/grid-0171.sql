SELECT p.Brand, SUM(s.Quantity * s."Unit Cost") AS v FROM Sales s LEFT JOIN Product p ON s.ProductKey = p.ProductKey WHERE NOT (COALESCE(s."Unit Cost", 0) = 18.9) GROUP BY p.Brand
