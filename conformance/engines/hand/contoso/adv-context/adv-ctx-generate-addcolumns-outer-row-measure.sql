-- Every category (with its blank row) times every color (with Product's blank row): sales and
-- products of both.
WITH c AS (SELECT CategoryKey, Category FROM Category UNION ALL SELECT NULL, NULL),
k AS (SELECT DISTINCT Color FROM Product UNION SELECT NULL),
p AS (SELECT ProductKey, Color, CategoryKey FROM Product)
SELECT c.Category, k.Color,
  (SELECT SUM(s.Amount) FROM Sales s JOIN p ON p.ProductKey = s.ProductKey WHERE p.Color = k.Color AND p.CategoryKey = c.CategoryKey),
  (SELECT NULLIF(COUNT(*), 0) FROM p WHERE p.Color = k.Color AND p.CategoryKey = c.CategoryKey)
FROM c, k ORDER BY c.Category NULLS FIRST, k.Color NULLS FIRST
