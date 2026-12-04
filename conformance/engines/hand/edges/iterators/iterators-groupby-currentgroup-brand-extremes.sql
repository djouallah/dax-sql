-- Sales grouped by the related Product[Brand] (the blank brand: the NULL-brand product, unknown and
-- NULL product keys): line count, quantity, least quantity, greatest price, average cost (a
-- decimal average: 4 places) and the count of negative-quantity lines.
WITH s AS (SELECT p.Brand, x.* FROM Sales x LEFT JOIN Product p ON p.ProductKey = x.ProductKey)
SELECT Brand,
  NULLIF(COUNT("Line Number"), 0),
  SUM(Quantity),
  MIN(Quantity),
  MAX("Unit Price"),
  CAST(AVG("Unit Cost") AS DECIMAL(18, 4)),
  SUM(CASE WHEN Quantity < 0 THEN 1 ELSE 0 END)
FROM s
GROUP BY Brand
ORDER BY Brand COLLATE en_us NULLS FIRST
