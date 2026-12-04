-- per Customer[Segment] ("" and NULL apart; Customer's blank row, the unknown customer keys, in
-- the NULL segment): one-way is the same as both ways from Customer to Sales; NONE leaves Sales
-- unfiltered; COUNTROWS(Customer) leaves the blank row out
WITH c AS (SELECT CustomerKey, Segment FROM Customer UNION ALL SELECT NULL, NULL),
seg AS (SELECT DISTINCT Segment FROM c),
s AS (
  SELECT c.Segment, s.Quantity * s."Unit Price" AS amt
  FROM Sales s LEFT JOIN Customer c ON c.CustomerKey = s.CustomerKey
),
m AS (
  SELECT seg.Segment,
    seg.Segment IS NULL AS isblank,
    (SELECT NULLIF(COUNT(CustomerKey), 0) FROM c WHERE c.Segment IS NOT DISTINCT FROM seg.Segment) AS customers,
    (SELECT SUM(amt) FROM s WHERE s.Segment IS NOT DISTINCT FROM seg.Segment) AS sales,
    (SELECT SUM(amt) FROM s WHERE s.Segment IS NOT DISTINCT FROM seg.Segment) AS oneway,
    (SELECT SUM(amt) FROM s) AS norel,
    (SELECT NULLIF(COUNT(*), 0) FROM s WHERE s.Segment IS NOT DISTINCT FROM seg.Segment) AS lines
  FROM seg
)
SELECT * FROM m ORDER BY Segment NULLS FIRST
