SELECT NULLIF(COUNT(*), 0) AS v FROM Inventory AS f JOIN Product AS o ON f.ProductKey = o.ProductKey
