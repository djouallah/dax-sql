-- Leaf rows (category, color, name), one subtotal per category for the (color, name) pair, and a grand total.
WITH s AS (SELECT c.Category, p.Color, p.Name, s.Amount FROM Sales s JOIN Product p USING (ProductKey) JOIN Category c USING (CategoryKey))
SELECT * FROM (
  SELECT Category, Color, Name, false AS ct, false AS pt, sum(Amount) AS s FROM s GROUP BY Category, Color, Name
  UNION ALL
  SELECT Category, NULL, NULL, false, true, sum(Amount) FROM s GROUP BY Category
  UNION ALL
  SELECT NULL, NULL, NULL, true, true, sum(Amount) FROM s)
ORDER BY ct, Category, pt, Color, Name
