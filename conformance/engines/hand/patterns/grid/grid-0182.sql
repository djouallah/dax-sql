SELECT NULLIF(COUNT(DISTINCT f."Order Number"), 0) AS v FROM Sales AS f JOIN Customer AS o ON f.CustomerKey = o.CustomerKey
