-- per product: the fixed decimal list price divided by 3 (a fixed decimal), by the weight (a double: still a fixed decimal),
-- and by zero (the alternate, -1)
SELECT ProductKey,
  CAST("List Price" / 3 AS DECIMAL(18,4)),
  CASE WHEN Weight IS NOT NULL AND Weight <> 0 THEN CAST(CAST("List Price" AS DOUBLE) / Weight AS DECIMAL(18,4)) END,
  CASE WHEN ("List Price" - "List Price") <> 0 THEN "List Price" / ("List Price" - "List Price") ELSE -1 END
FROM Product
ORDER BY ProductKey
