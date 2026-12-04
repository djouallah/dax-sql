-- the four products (by name, with Product's blank row) of the largest total weight (blank for a key
-- matching no product), ties by name
WITH names AS (SELECT DISTINCT Product FROM Product UNION SELECT NULL),
s AS (SELECT p.Product, s.Quantity * p.Weight AS w FROM Sales s LEFT JOIN Product p ON p.ProductKey = s.ProductKey),
m AS (SELECT n.Product, (SELECT SUM(w) FROM s WHERE s.Product IS NOT DISTINCT FROM n.Product) AS m0 FROM names n),
r AS (SELECT *, rank() OVER (ORDER BY m0 DESC NULLS LAST, Product ASC NULLS FIRST) AS rk FROM m)
SELECT Product, m0 FROM r WHERE rk <= 4
