SELECT o.Color, NULLIF(COUNT(*), 0) AS v FROM Inventory AS f JOIN Product AS o ON f.ProductKey = o.ProductKey WHERE coalesce(f."On Hand", 0) < 90 GROUP BY o.Color
