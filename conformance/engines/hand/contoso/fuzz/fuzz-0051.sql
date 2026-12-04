-- Per category (with its blank row): the smallest amount sold, 0 when none.
WITH cats AS (SELECT CategoryKey, Category FROM Category UNION ALL SELECT NULL, NULL)
SELECT c.Category,
  abs(coalesce((SELECT min(s.Amount) FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey WHERE p.CategoryKey = c.CategoryKey), 0))
FROM cats c
