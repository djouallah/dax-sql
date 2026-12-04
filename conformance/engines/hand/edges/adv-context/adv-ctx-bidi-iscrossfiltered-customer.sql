-- Product[Product] = "Container Ship": Customer crossfiltered through Sales (both ways), not
-- filtered directly; Store not reached; the segments of the customers reached
WITH s AS (
  SELECT s.CustomerKey FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
  WHERE p.Product = 'Container Ship'
),
seg AS (
  SELECT c.Segment FROM Customer c WHERE c.CustomerKey IN (SELECT CustomerKey FROM s)
  UNION ALL
  SELECT NULL WHERE EXISTS (SELECT 1 FROM s WHERE CustomerKey IS NULL OR CustomerKey NOT IN (SELECT CustomerKey FROM Customer))
),
v AS (SELECT DISTINCT Segment FROM seg)
SELECT true, false, false, true,
  CASE WHEN (SELECT COUNT(*) FROM v) = 1 THEN (SELECT Segment FROM v) ELSE 'several' END
