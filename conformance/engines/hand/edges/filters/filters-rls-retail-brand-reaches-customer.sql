-- Retail role: only Retail customers and their sales. By Product[Brand] (with Product's blank row):
-- lines, sales; the brand reaches Customer back through the both-directions Sales relationship, so
-- the Customer rows, their segments and the customers above 1000 of the brand's sales are those
-- with sales of the brand; with CROSSFILTER ONEWAY every Retail customer
WITH vc AS (SELECT * FROM Customer WHERE lower(Segment) = 'retail'),
s AS (
  SELECT p.Brand, s.CustomerKey, s.Quantity * s."Unit Price" AS amt
  FROM Sales AS s JOIN vc ON vc.CustomerKey = s.CustomerKey
  LEFT JOIN Product AS p ON p.ProductKey = s.ProductKey
),
g AS (SELECT DISTINCT Brand FROM Product UNION SELECT NULL),
m AS (
  SELECT g.Brand,
    (SELECT NULLIF(COUNT(*), 0) FROM s WHERE s.Brand IS NOT DISTINCT FROM g.Brand) AS lines,
    (SELECT SUM(amt) FROM s WHERE s.Brand IS NOT DISTINCT FROM g.Brand) AS sales,
    (SELECT NULLIF(COUNT(*), 0) FROM vc WHERE vc.CustomerKey IN (SELECT CustomerKey FROM s WHERE s.Brand IS NOT DISTINCT FROM g.Brand)) AS cust_rows,
    (SELECT NULLIF(COUNT(*), 0) FROM vc) AS one_way,
    (SELECT string_agg(COALESCE(Segment, ''), ', ' ORDER BY COALESCE(Segment, '') COLLATE en_us)
       FROM (SELECT DISTINCT Segment FROM vc WHERE vc.CustomerKey IN (SELECT CustomerKey FROM s WHERE s.Brand IS NOT DISTINCT FROM g.Brand))) AS segments,
    (SELECT NULLIF(COUNT(*), 0) FROM (
       SELECT CustomerKey FROM s WHERE s.Brand IS NOT DISTINCT FROM g.Brand GROUP BY CustomerKey HAVING SUM(amt) > 1000)) AS big
  FROM g
)
SELECT * FROM m
WHERE lines IS NOT NULL OR sales IS NOT NULL OR cust_rows IS NOT NULL OR one_way IS NOT NULL
   OR segments IS NOT NULL OR big IS NOT NULL
ORDER BY Brand IS NOT NULL, Brand COLLATE en_us
