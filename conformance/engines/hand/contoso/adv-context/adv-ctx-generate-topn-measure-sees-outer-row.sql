-- Per category (with its blank row): the names (with Product's blank row) with the top sales in the
-- category; ties (all blank) keep every name.
WITH c AS (SELECT CategoryKey, Category FROM Category UNION ALL SELECT NULL, NULL),
n AS (SELECT DISTINCT Name FROM Product UNION SELECT NULL),
v AS (
  SELECT c.Category, n.Name,
    (SELECT SUM(s.Amount) FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
      WHERE p.Name = n.Name AND p.CategoryKey = c.CategoryKey) AS amt
  FROM c, n),
r AS (SELECT *, rank() OVER (PARTITION BY Category ORDER BY COALESCE(amt, 0) DESC) AS rk FROM v)
SELECT Category, Name FROM r WHERE rk = 1 ORDER BY Category NULLS FIRST, Name NULLS FIRST
