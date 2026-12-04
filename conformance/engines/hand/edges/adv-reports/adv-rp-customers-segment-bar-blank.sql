-- per Customer[Segment] (Customer's blank row, the sales of unknown keys, merged into the stored
-- blank; empty text apart): distinct sales customer keys (with and without the blank key), the
-- average sales per customer key of the segment, customers of the segment with sales over 1000
WITH f AS (
  SELECT c.Segment, s.CustomerKey, s.Quantity * s."Unit Price" AS amt
  FROM Sales AS s LEFT JOIN Customer AS c ON c.CustomerKey = s.CustomerKey
),
-- the customer keys of each segment: Customer's rows and its blank row (the unknown keys' sales)
k AS (
  SELECT c.Segment, c.CustomerKey,
    (SELECT SUM(s.Quantity * s."Unit Price") FROM Sales AS s WHERE s.CustomerKey = c.CustomerKey) AS amt
  FROM Customer AS c
  UNION ALL
  SELECT NULL, NULL,
    (SELECT SUM(s.Quantity * s."Unit Price") FROM Sales AS s
     WHERE s.CustomerKey IS NULL OR s.CustomerKey NOT IN (SELECT CustomerKey FROM Customer WHERE CustomerKey IS NOT NULL))
),
g AS (SELECT DISTINCT Segment FROM k),
m AS (
  SELECT g.Segment,
    (SELECT NULLIF(COUNT(DISTINCT coalesce(CAST(f.CustomerKey AS VARCHAR), '<blank>')), 0) FROM f WHERE f.Segment IS NOT DISTINCT FROM g.Segment) AS customers,
    (SELECT NULLIF(COUNT(DISTINCT f.CustomerKey), 0) FROM f WHERE f.Segment IS NOT DISTINCT FROM g.Segment) AS customers_nb,
    (SELECT AVG(k.amt) FROM k WHERE k.Segment IS NOT DISTINCT FROM g.Segment) AS avg_pc,
    (SELECT NULLIF(COUNT(*), 0) FROM k WHERE k.Segment IS NOT DISTINCT FROM g.Segment AND k.amt > 1000) AS big
  FROM g
)
SELECT * FROM m
WHERE customers IS NOT NULL OR customers_nb IS NOT NULL OR avg_pc IS NOT NULL OR big IS NOT NULL
ORDER BY customers DESC NULLS LAST, Segment IS NOT NULL, lower(Segment)
