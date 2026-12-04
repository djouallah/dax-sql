SELECT o.SubcategoryKey, NULLIF(COUNT(*), 0) AS v FROM Inventory AS f JOIN Product AS o ON f.ProductKey = o.ProductKey WHERE f.ProductKey = 18 GROUP BY o.SubcategoryKey
