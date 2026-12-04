-- TOPN(4, ADDCOLUMNS(VALUES('Product'[Color]), LEN(CONCATENATEX(VALUES('Customer'[Segment]), ...,
-- ","))), m0 DESC, Color ASC). No context transition: every Segment value and the blank row,
-- whatever the color; a blank is "".
WITH seg AS (SELECT DISTINCT Segment FROM Customer UNION SELECT NULL),
l AS (SELECT SUM(length(COALESCE(Segment, ''))) + COUNT(*) - 1 AS m0 FROM seg),
col AS (SELECT DISTINCT Color FROM Product UNION SELECT NULL),
m AS (SELECT col.Color, l.m0 FROM col CROSS JOIN l)
SELECT Color, m0 FROM (SELECT *, rank() OVER (ORDER BY m0 DESC, Color ASC NULLS FIRST) AS r FROM m) WHERE r <= 4
