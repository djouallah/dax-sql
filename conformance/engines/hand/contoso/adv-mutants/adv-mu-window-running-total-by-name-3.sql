-- VALUES(Product[Name]) with the blank row; names descending (blank last); Sales Amount from the row
-- before the current one (clamped to the first) to the last row.
WITH names AS (SELECT DISTINCT Name FROM Product UNION ALL SELECT NULL),
m AS (SELECT p.Name, sum(s.Amount) AS a FROM Sales s LEFT JOIN Product p ON p.ProductKey = s.ProductKey GROUP BY p.Name),
v AS (SELECT n.Name, m.a FROM names n LEFT JOIN m ON m.Name IS NOT DISTINCT FROM n.Name)
SELECT Name, sum(a) OVER (ORDER BY Name DESC NULLS LAST ROWS BETWEEN 1 PRECEDING AND UNBOUNDED FOLLOWING) FROM v
ORDER BY Name NULLS FIRST
