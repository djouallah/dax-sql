-- ALL(Product[Name]) ignores the color filter (blank row included); each name's Sales Amount keeps
-- Color = "Red". RANKX ascending (blank as 0), skip and dense.
WITH names AS (SELECT DISTINCT Name FROM Product UNION ALL SELECT NULL),
m AS (SELECT p.Name, sum(s.Amount) AS a FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey WHERE p.Color = 'Red' GROUP BY p.Name),
v AS (SELECT n.Name, m.a FROM names n LEFT JOIN m ON m.Name IS NOT DISTINCT FROM n.Name)
SELECT Name, rank() OVER (ORDER BY coalesce(a, 0)), dense_rank() OVER (ORDER BY coalesce(a, 0)) FROM v
ORDER BY Name NULLS FIRST
