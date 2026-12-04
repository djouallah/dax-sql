-- Retail role: only Retail customers' sales. Per Customer divides Sales Amount by Customers No
-- Blank; Margin % and Customers No Blank are returned as they are
WITH vc AS (SELECT * FROM Customer WHERE lower(Segment) = 'retail'),
s AS (
  SELECT vc.Segment, s.CustomerKey, s.Quantity * s."Unit Price" AS amt, s.Quantity * s."Unit Cost" AS cost
  FROM Sales s JOIN vc ON vc.CustomerKey = s.CustomerKey
),
a AS (
  SELECT g.Segment, SUM(amt) AS amt, SUM(cost) AS cost, NULLIF(COUNT(DISTINCT s.CustomerKey), 0) AS cust
  FROM (SELECT DISTINCT Segment FROM vc) g LEFT JOIN s ON s.Segment = g.Segment
  GROUP BY g.Segment
),
m AS (
  SELECT Segment,
    CASE WHEN cust IS NOT NULL THEN amt / cust END AS pc,
    CASE WHEN COALESCE(amt, 0) <> 0 THEN (amt - COALESCE(cost, 0)) / amt END AS mpct,
    cust
  FROM a
)
SELECT * FROM m WHERE pc IS NOT NULL OR mpct IS NOT NULL OR cust IS NOT NULL
ORDER BY Segment NULLS FIRST
