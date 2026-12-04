-- role Retail: Customer[Segment] = "Retail" reaches Sales (not Customer's blank row); the security
-- filter does not go on from Sales to Product, even with CROSSFILTER BOTH
WITH c AS (SELECT CustomerKey FROM Customer WHERE Segment = 'Retail'),
s AS (SELECT * FROM Sales WHERE CustomerKey IN (SELECT CustomerKey FROM c))
SELECT
  (SELECT NULLIF(COUNT(*), 0) FROM Product),
  (SELECT NULLIF(COUNT(*), 0) FROM Product),
  (SELECT NULLIF(COUNT(*), 0) FROM c),
  (SELECT NULLIF(COUNT(*), 0) FROM s),
  CAST(NULL AS BIGINT)
