-- every brand (the blank row's blank merged with the blank brand), its quantity and its rank
WITH b AS (SELECT DISTINCT Brand FROM Product UNION SELECT NULL),
q AS (
  SELECT p.Brand, SUM(s.Quantity) AS q
  FROM Sales s LEFT JOIN Product p ON p.ProductKey = s.ProductKey
  GROUP BY p.Brand
),
a AS (SELECT b.Brand, q.q FROM b LEFT JOIN q ON q.Brand IS NOT DISTINCT FROM b.Brand)
SELECT Brand, q, rank() OVER (ORDER BY q DESC NULLS LAST) FROM a
ORDER BY Brand COLLATE en_us NULLS FIRST
