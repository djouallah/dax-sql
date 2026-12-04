-- Retail role: only Retail customers (and their sales) are visible; Target is not reached from
-- Customer (its total)
WITH vc AS (SELECT * FROM Customer WHERE lower(Segment) = 'retail'),
g AS (SELECT DISTINCT Segment FROM vc),
s AS (
  SELECT vc.Segment, s.Quantity * s."Unit Price" AS amt
  FROM Sales s JOIN vc ON vc.CustomerKey = s.CustomerKey
),
m AS (
  SELECT g.Segment,
    (SELECT SUM(Target) FROM Target) AS tgt,
    (SELECT SUM(amt) FROM s WHERE s.Segment IS NOT DISTINCT FROM g.Segment) AS amt,
    (SELECT NULLIF(COUNT(*), 0) FROM vc WHERE vc.Segment IS NOT DISTINCT FROM g.Segment) AS n
  FROM g
)
SELECT * FROM m WHERE tgt IS NOT NULL OR amt IS NOT NULL OR n IS NOT NULL
ORDER BY Segment NULLS FIRST
