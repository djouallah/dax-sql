SELECT o.City, COUNT(*) AS v FROM Sales AS f JOIN Customer AS o ON f.CustomerKey = o.CustomerKey WHERE f.Quantity <> 4 GROUP BY o.City
