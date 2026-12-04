-- Product names (with Product's blank row, last in descending order): sales and the running total
-- from the first name in descending order.
WITH names AS (SELECT DISTINCT Name FROM Product UNION ALL SELECT NULL),
sn AS (SELECT p.Name, sum(s.Amount) AS v FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey GROUP BY ALL),
r AS (SELECT n.Name, sn.v AS sales, sum(sn.v) OVER (ORDER BY n.Name DESC NULLS LAST ROWS UNBOUNDED PRECEDING) AS cum
      FROM names n LEFT JOIN sn ON sn.Name = n.Name)
SELECT * FROM r WHERE sales IS NOT NULL OR cum IS NOT NULL ORDER BY Name DESC NULLS LAST
