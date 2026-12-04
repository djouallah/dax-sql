-- A filter after the last level narrows the detail rows (category), not the total.
WITH s AS (SELECT c.Category, p.Color, s.Amount FROM Sales s JOIN Product p USING (ProductKey) JOIN Category c USING (CategoryKey))
SELECT * FROM (
  SELECT Category, false AS ct, sum(Amount) AS s FROM s WHERE Color = 'Red' GROUP BY Category
  UNION ALL
  SELECT NULL, true, sum(Amount) FROM s)
ORDER BY ct, Category
