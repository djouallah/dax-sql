SELECT o.SubcategoryKey, NULLIF(COUNT(*), 0) AS v FROM Inventory AS f JOIN Product AS o ON f.ProductKey = o.ProductKey WHERE o.SubcategoryKey IN (8, 5) GROUP BY o.SubcategoryKey
