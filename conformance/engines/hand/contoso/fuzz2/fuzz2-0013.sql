-- No grouping: HASONEVALUE(Quarter) false, so 0; the total quantity (MINX over cities without a
-- context transition) over the colors whose red sales kept exceed 100.
WITH colors AS (SELECT DISTINCT Color FROM Product UNION ALL SELECT NULL),
k AS (SELECT count(*) AS n FROM colors c
      WHERE (SELECT coalesce(sum(s.Amount), 0) FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey WHERE p.Color = c.Color AND p.Color = 'Red') > 100)
SELECT 0 AS m0, CASE WHEN k.n <> 0 THEN (SELECT sum(Qty) FROM Sales) / k.n END AS m1 FROM k
