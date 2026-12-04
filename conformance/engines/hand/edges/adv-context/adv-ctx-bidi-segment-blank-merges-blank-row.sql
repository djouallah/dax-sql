-- per Customer[Segment] (Customer's blank row merged into the stored blank; empty text apart):
-- Target is not reached from Customer (its total on every row); sales; customers of the segment
WITH g AS (SELECT DISTINCT Segment FROM Customer UNION SELECT NULL),
s AS (
  SELECT c.Segment, s.Quantity * s."Unit Price" AS amt
  FROM Sales s LEFT JOIN Customer c ON c.CustomerKey = s.CustomerKey
),
m AS (
  SELECT g.Segment,
    (SELECT SUM(Target) FROM Target) AS tgt,
    (SELECT SUM(amt) FROM s WHERE s.Segment IS NOT DISTINCT FROM g.Segment) AS amt,
    (SELECT NULLIF(COUNT(*), 0) FROM Customer c WHERE c.Segment IS NOT DISTINCT FROM g.Segment) AS n
  FROM g
)
SELECT * FROM m WHERE tgt IS NOT NULL OR amt IS NOT NULL OR n IS NOT NULL
ORDER BY Segment NULLS FIRST
