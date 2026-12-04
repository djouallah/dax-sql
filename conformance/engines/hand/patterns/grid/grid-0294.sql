SELECT c.SubcategoryKey, SUM(f.Quantity * f."Net Price") / NULLIF(COUNT(DISTINCT f."Order Number"), 0) AS v
FROM Sales AS f JOIN Product AS b ON f.ProductKey = b.ProductKey JOIN Subcategory AS c ON b.SubcategoryKey = c.SubcategoryKey
GROUP BY c.SubcategoryKey
