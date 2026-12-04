-- per brand; Per Customer divides only the measure it is applied to when ISSELECTEDMEASURE names it
-- (Margin), by Customers No Blank; Margin % and Lines are returned as they are (the item is not
-- applied again to the measures they reference)
WITH b AS (SELECT DISTINCT Brand FROM Product UNION SELECT NULL),
s AS (
  SELECT p.Brand, s.CustomerKey, s.Quantity * s."Unit Price" AS amt, s.Quantity * s."Unit Cost" AS cost
  FROM Sales s LEFT JOIN Product p ON p.ProductKey = s.ProductKey
),
a AS (
  SELECT b.Brand, SUM(s.amt) AS amt, SUM(s.cost) AS cost, COUNT(s.amt) AS lines,
         NULLIF(COUNT(DISTINCT s.CustomerKey), 0) AS cust
  FROM b LEFT JOIN s ON s.Brand IS NOT DISTINCT FROM b.Brand
  GROUP BY b.Brand
),
x AS (
  SELECT Brand, amt, lines, cust,
    CASE WHEN amt IS NULL AND cost IS NULL THEN NULL ELSE COALESCE(amt, 0) - COALESCE(cost, 0) END AS margin
  FROM a
),
m AS (
  SELECT Brand,
    CASE WHEN COALESCE(amt, 0) <> 0 THEN margin / amt END AS mpct,
    CASE WHEN COALESCE(amt, 0) <> 0 THEN margin / amt END AS mpct_pc,
    CASE WHEN cust IS NOT NULL THEN margin / cust END AS margin_pc,
    NULLIF(lines, 0) AS lines
  FROM x
)
SELECT * FROM m WHERE mpct IS NOT NULL OR mpct_pc IS NOT NULL OR margin_pc IS NOT NULL OR lines IS NOT NULL
ORDER BY Brand NULLS FIRST
