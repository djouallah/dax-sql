-- SUMMARIZECOLUMNS by category (unmatched sales in the blank row), its Category replaced by the
-- position of the value in VALUES(Category[Category]) ordered ASC (Category's blank row included, first).
WITH sc AS (
  SELECT c.Category, sum(s.Amount) AS s
  FROM Sales s LEFT JOIN Product p ON p.ProductKey = s.ProductKey
  LEFT JOIN Category c ON c.CategoryKey = p.CategoryKey
  GROUP BY c.Category HAVING sum(s.Amount) IS NOT NULL),
v AS (SELECT DISTINCT Category FROM Category UNION SELECT NULL),
idx AS (SELECT Category, row_number() OVER (ORDER BY coalesce(Category, '') ASC) - 1 AS i FROM v)
SELECT sc.s, idx.i FROM sc JOIN idx ON idx.Category IS NOT DISTINCT FROM sc.Category
