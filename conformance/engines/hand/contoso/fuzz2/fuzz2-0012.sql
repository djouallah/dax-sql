-- Per category (blank row included): no filter in a row context, so the total returns; HASONEVALUE(Color) false: blank.
WITH c AS (SELECT DISTINCT Category FROM Category UNION ALL SELECT NULL)
SELECT Category, (SELECT sum(ReturnQty) FROM Returns),
  CASE WHEN (SELECT count(DISTINCT Color) FROM Product) = 1 THEN (SELECT coalesce(max(Qty), 0) FROM Sales) END
FROM c
