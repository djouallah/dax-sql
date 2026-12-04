-- Product's blank row: the Sales lines whose ProductKey Product lacks (999) or is NULL, by
-- Sales[ProductKey]; RELATED weight is blank for them, so the weight is blank
WITH s AS (
  SELECT * FROM Sales WHERE ProductKey IS NULL OR ProductKey NOT IN (SELECT ProductKey FROM Product)
)
SELECT ProductKey, COUNT(*), SUM(Quantity), SUM(Quantity * "Unit Price"),
  SUM(Quantity * "Unit Price") - SUM(Quantity * "Unit Cost"),
  CAST(NULL AS DOUBLE)
FROM s GROUP BY ProductKey ORDER BY ProductKey NULLS FIRST
