SELECT o.City, SUM(f.Quantity * f."Net Price") AS v FROM Sales AS f JOIN Customer AS o ON f.CustomerKey = o.CustomerKey GROUP BY o.City
