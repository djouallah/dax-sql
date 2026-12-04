SELECT SUM(f.Quantity * f."Unit Cost") AS v FROM Sales AS f JOIN Customer AS o ON f.CustomerKey = o.CustomerKey
