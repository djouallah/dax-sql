-- Per color (with the blank row), categories both Clothing and Accessories (none): each name's value
-- is blank, as is the current one, so the rank is 1.
WITH col AS (SELECT DISTINCT Color FROM Product UNION ALL SELECT NULL),
k AS (SELECT CategoryKey FROM Category WHERE Category IN ('Clothing') AND Category IN ('Accessories')),
cur AS (SELECT max(s.Qty) AS v FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey WHERE p.CategoryKey IN (SELECT CategoryKey FROM k)),
vals AS (SELECT n.Name,
           (SELECT sum(s.Amount) FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
             WHERE p.Name = n.Name AND p.CategoryKey IN (SELECT CategoryKey FROM k)) AS sh
         FROM (SELECT DISTINCT Name FROM Product UNION ALL SELECT NULL) n)
SELECT col.Color,
  1 + (SELECT count(*) FROM vals, cur WHERE coalesce(CASE WHEN vals.sh IS NOT NULL THEN 1 END * 2, 0) + coalesce(cur.v, 0) > coalesce(cur.v, 0))
FROM col
