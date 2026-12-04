-- Per category (with its blank row): FILTER(ALL(Product)) is a filter on Product's expanded table
-- (Category in it), so it replaces the category like ALL(Product); FILTER(ALL(Color)) keeps it.
WITH c AS (SELECT CategoryKey, Category FROM Category UNION ALL SELECT NULL, NULL),
s AS (SELECT p.Color, p.CategoryKey, s.Amount FROM Sales s LEFT JOIN Product p ON p.ProductKey = s.ProductKey),
m AS (
  SELECT c.Category,
    (SELECT SUM(Amount) FROM s WHERE s.CategoryKey IS NOT DISTINCT FROM c.CategoryKey) AS a,
    (SELECT SUM(Amount) FROM s WHERE Color = 'Red') AS b,
    (SELECT SUM(Amount) FROM s WHERE Color = 'Red' AND s.CategoryKey IS NOT DISTINCT FROM c.CategoryKey) AS d,
    (SELECT SUM(Amount) FROM s WHERE Color = 'Red') AS e,
    (SELECT SUM(Amount) FROM s) AS f
  FROM c)
SELECT * FROM m WHERE COALESCE(a, b, d, e, f) IS NOT NULL ORDER BY Category NULLS FIRST
