-- by Customer[Segment] (Customer's blank row, for sales of unknown customers, in the blank segment):
-- Per Customer changes only the measures it names (Margin): Margin % and Avg Per Customer as they are
WITH seg AS (SELECT DISTINCT Segment FROM Customer UNION SELECT NULL),
s AS (
  SELECT c.Segment, x.CustomerKey AS ck, c.CustomerKey AS cust, x.Quantity * x."Unit Price" AS amt, x.Quantity * x."Unit Cost" AS cost
  FROM Sales x LEFT JOIN Customer c ON c.CustomerKey = x.CustomerKey),
-- the customers of the segment, the blank row among them for the blank segment
cu AS (
  SELECT Segment, CustomerKey AS cust FROM Customer
  UNION ALL SELECT NULL, NULL),
m AS (
  SELECT g.Segment,
    (SELECT SUM(amt) FROM s WHERE s.Segment IS NOT DISTINCT FROM g.Segment) AS sa,
    (SELECT SUM(cost) FROM s WHERE s.Segment IS NOT DISTINCT FROM g.Segment) AS tc,
    (SELECT COUNT(DISTINCT ck) FROM s WHERE s.Segment IS NOT DISTINCT FROM g.Segment) AS cnb,
    (SELECT AVG(v) FROM (
       SELECT (SELECT SUM(amt) FROM s WHERE s.cust IS NOT DISTINCT FROM cu.cust) AS v
       FROM cu WHERE cu.Segment IS NOT DISTINCT FROM g.Segment)) AS apc
  FROM seg g),
r AS (
  SELECT Segment,
    (sa - COALESCE(tc, 0)) / NULLIF(sa, 0) AS mpct,
    apc,
    (COALESCE(sa, 0) - COALESCE(tc, 0)) / NULLIF(cnb, 0) AS margin_pc,
    sa, tc
  FROM m)
SELECT Segment, mpct, apc, CASE WHEN sa IS NULL AND tc IS NULL THEN NULL ELSE margin_pc END AS margin
FROM r
WHERE mpct IS NOT NULL OR apc IS NOT NULL OR (margin_pc IS NOT NULL AND NOT (sa IS NULL AND tc IS NULL))
ORDER BY Segment NULLS FIRST, margin NULLS FIRST
