-- By Customer[Segment] ("" apart from the blank segment: the NULL segment plus Customer's blank row,
-- which gathers the sales of unknown and NULL customer keys). Over the segment's customer keys
-- (blank row included where visible): the average of the non-blank quantities, the average with
-- 0 for no sales, the average over the Customer table (no blank row), and AVERAGE of the lines.
WITH s AS (
  SELECT CASE WHEN x.CustomerKey IN (SELECT CustomerKey FROM Customer) THEN x.CustomerKey END AS ck, x.Quantity, x.Quantity * x."Unit Price" AS amt
  FROM Sales x),
k AS (  -- the customer keys with their segment, and the blank row
  SELECT CustomerKey AS ck, Segment, false AS blankrow FROM Customer
  UNION ALL SELECT NULL, NULL, true),
q AS (
  SELECT k.ck, k.Segment, k.blankrow, (SELECT SUM(Quantity) FROM s WHERE s.ck IS NOT DISTINCT FROM k.ck) AS qty,
    (SELECT SUM(amt) FROM s WHERE s.ck IS NOT DISTINCT FROM k.ck) AS amt
  FROM k)
SELECT Segment, Segment IS NULL AS isblank,
  AVG(qty) AS a1,
  AVG(COALESCE(qty, 0)) AS a2,
  AVG(qty) FILTER (WHERE NOT blankrow) AS a3,
  AVG(amt) AS a4,
  (SELECT AVG(s.Quantity) FROM s JOIN q q2 ON q2.ck IS NOT DISTINCT FROM s.ck WHERE q2.Segment IS NOT DISTINCT FROM q.Segment) AS a5
FROM q
GROUP BY Segment
ORDER BY Segment COLLATE en_us NULLS FIRST, isblank
