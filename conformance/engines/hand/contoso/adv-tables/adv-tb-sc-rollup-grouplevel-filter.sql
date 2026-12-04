-- Leaf rows (category, name) unfiltered; the category subtotals (name rolled up) take the group-level filter (Red); the grand total none.
WITH s AS (SELECT c.Category, p.Name, p.Color, s.Amount FROM Sales s JOIN Product p USING (ProductKey) JOIN Category c USING (CategoryKey))
SELECT * FROM (
  SELECT Category, Name, false AS ct, false AS nt, sum(Amount) AS s FROM s GROUP BY Category, Name
  UNION ALL
  SELECT Category, NULL, false, true, sum(Amount) FROM s WHERE Color = 'Red' GROUP BY Category
  UNION ALL
  SELECT NULL, NULL, true, true, sum(Amount) FROM s)
ORDER BY ct, Category, nt, Name
