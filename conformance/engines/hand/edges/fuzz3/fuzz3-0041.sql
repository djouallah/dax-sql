-- no CALCULATE: the segment's row context filters nothing, every row is the same. m0: per quarter
-- of the sales, the length of every product name (VALUES: names and one blank, from the blank row
-- and the product of no name) joined with ','. m1: DISTINCTCOUNT of the years.
WITH seg AS (SELECT DISTINCT Segment FROM Customer UNION SELECT NULL),
names AS (SELECT DISTINCT Product FROM Product UNION SELECT NULL),
len AS (SELECT sum(length(coalesce(Product, ''))) + count(*) - 1 AS n FROM names),
q AS (SELECT DISTINCT d.Quarter FROM Sales s JOIN "Date" d ON d."Date" = s."Order Date")
SELECT seg.Segment, (SELECT sum(len.n) FROM q, len), (SELECT nullif(count(DISTINCT Year), 0) FROM "Date")
FROM seg
