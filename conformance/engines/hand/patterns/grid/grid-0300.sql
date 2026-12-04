SELECT g.SubcategoryKey,
  (SELECT NULLIF(COUNT(*), 0) FROM Inventory i JOIN Product p ON i.ProductKey = p.ProductKey WHERE p.SubcategoryKey = g.SubcategoryKey) AS x,
  (SELECT SUM(s.Quantity * s."Unit Cost") FROM Sales s JOIN Product p ON s.ProductKey = p.ProductKey WHERE p.SubcategoryKey = g.SubcategoryKey) AS y
FROM (SELECT DISTINCT SubcategoryKey FROM Product) g
