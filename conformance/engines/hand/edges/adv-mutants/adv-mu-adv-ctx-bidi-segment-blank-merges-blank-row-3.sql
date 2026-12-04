-- = BLANK() and = "" take the stored blank, the empty text and the blank row (unmatched keys);
-- ISBLANK and == BLANK() the stored blank and the blank row; == "" the empty text only
WITH s AS (
  SELECT k.CustomerKey AS ck, k.Segment, s.Quantity * s."Unit Price" AS amt
  FROM Sales s LEFT JOIN Customer k ON k.CustomerKey = s.CustomerKey
)
SELECT
  SUM(amt) FILTER (WHERE Segment IS NULL OR Segment = ''),
  SUM(amt) FILTER (WHERE Segment IS NULL),
  SUM(amt) FILTER (WHERE Segment = ''),
  SUM(amt) FILTER (WHERE Segment IS NULL OR Segment = ''),
  SUM(amt) FILTER (WHERE Segment IS NULL),
  NULLIF(COUNT(*) FILTER (WHERE Segment IS NULL), 0)
FROM s
