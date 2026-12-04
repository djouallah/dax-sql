-- VALUES(Product[Name]) with Product's blank row (one side of Sales->Product); Quantity per name,
-- sales whose product is unmatched land on the blank row. RANK SKIP by quantity descending, blanks first.
WITH names AS (SELECT DISTINCT Name FROM Product UNION ALL SELECT NULL),
m AS (SELECT p.Name, sum(s.Qty) AS q FROM Sales s LEFT JOIN Product p ON p.ProductKey = s.ProductKey GROUP BY p.Name),
v AS (SELECT n.Name, m.q FROM names n LEFT JOIN m ON m.Name IS NOT DISTINCT FROM n.Name)
SELECT Name, q, rank() OVER (ORDER BY q DESC NULLS FIRST) FROM v
ORDER BY Name NULLS FIRST
