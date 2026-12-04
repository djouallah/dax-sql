-- every brand of ALL(Product[Brand]) (the blank brand with the blank row); q only where the filter
-- kept it (quantity over 500), blank for the brands ADDMISSINGITEMS adds back
WITH b AS (SELECT DISTINCT Brand FROM Product UNION SELECT NULL),
q AS (
  SELECT p.Brand, SUM(s.Quantity) AS q
  FROM Sales s LEFT JOIN Product p ON p.ProductKey = s.ProductKey
  GROUP BY p.Brand
)
SELECT b.Brand, CASE WHEN q.q > 500 THEN q.q END
FROM b LEFT JOIN q ON q.Brand IS NOT DISTINCT FROM b.Brand
ORDER BY b.Brand COLLATE en_us NULLS FIRST
