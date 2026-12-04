-- TOPN(2, ADDCOLUMNS(VALUES('Customer'[Segment]), COUNTROWS('Product') * 2 + [Unshipped Lines]),
-- m0 DESC, Segment ASC). Segment's values: each distinct value ('' apart from blank) and the blank
-- row. Product is not filtered by Customer (Sales -> Product is one way): its rows (COUNTROWS of a table leaves out its blank
-- row). Unshipped Lines: the segment's sales with a blank ship date (blank segment: customers with
-- a blank segment and sales of no known customer).
WITH seg AS (SELECT DISTINCT Segment FROM Customer UNION SELECT NULL),
s AS (SELECT c.Segment, x."Ship Date" FROM Sales x LEFT JOIN Customer c ON c.CustomerKey = x.CustomerKey),
m AS (
  SELECT seg.Segment,
    (SELECT COUNT(*) FROM Product) * 2
      + COALESCE((SELECT NULLIF(COUNT(*), 0) FROM s WHERE s.Segment IS NOT DISTINCT FROM seg.Segment AND s."Ship Date" IS NULL), 0) AS m0
  FROM seg
)
SELECT Segment, m0 FROM (
  SELECT *, rank() OVER (ORDER BY m0 DESC, Segment ASC NULLS FIRST) AS r FROM m
) WHERE r <= 2
