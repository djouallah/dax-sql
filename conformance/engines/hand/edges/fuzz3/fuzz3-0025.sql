-- TOPN(2, SUMMARIZECOLUMNS('Customer'[Segment], COALESCE(MAX(Unit Price), 0)), m0 DESC): every
-- Segment value and the blank row (sales of no known customer), never blank
WITH seg AS (SELECT DISTINCT Segment FROM Customer UNION SELECT NULL),
s AS (SELECT c.Segment, x."Unit Price" FROM Sales x LEFT JOIN Customer c ON c.CustomerKey = x.CustomerKey),
m AS (SELECT seg.Segment, COALESCE((SELECT MAX("Unit Price") FROM s WHERE s.Segment IS NOT DISTINCT FROM seg.Segment), 0) AS m0 FROM seg)
SELECT Segment, m0 FROM (SELECT *, rank() OVER (ORDER BY m0 DESC) AS r FROM m) WHERE r <= 2
