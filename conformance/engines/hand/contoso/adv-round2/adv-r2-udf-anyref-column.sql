-- By category: max - min of its products' prices and of its sales rows' quantities.
WITH g AS (SELECT c.Category,
        (SELECT max(Price) - min(Price) FROM Product p WHERE p.CategoryKey = c.CategoryKey) AS ps,
        (SELECT max(Qty) - min(Qty) FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey WHERE p.CategoryKey = c.CategoryKey) AS qs
      FROM Category c)
SELECT * FROM g WHERE ps IS NOT NULL OR qs IS NOT NULL ORDER BY Category
