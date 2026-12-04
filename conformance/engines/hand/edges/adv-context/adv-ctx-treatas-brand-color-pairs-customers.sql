-- Sales whose product's (Brand, Color) is one of the TREATAS pairs (DAX compares text case-insensitively);
-- Customer is filtered by those Sales (both directions): its blank row is in when a filtered line's
-- CustomerKey has no Customer, but COUNTROWS(Customer) counts the table's own rows, never the blank row.
-- Segments with neither Sales nor Customers are dropped.
WITH pairs(brand, color) AS (VALUES ('Contoso', 'Black'), ('Fabrikam', 'Blue'), ('Ünïcorn', 'Silver')),
fs AS (
  SELECT s.*
  FROM Sales AS s
  JOIN Product AS p ON p.ProductKey = s.ProductKey
  JOIN pairs AS t ON lower(p.Brand) = lower(t.brand) AND lower(p.Color) = lower(t.color)
),
lines AS (
  SELECT c.Segment AS seg, c.CustomerKey AS ck, fs.Quantity * fs."Unit Price" AS amt
  FROM fs LEFT JOIN Customer AS c ON c.CustomerKey = fs.CustomerKey
),
custs AS (
  -- the Customer rows the filtered Sales reach
  SELECT DISTINCT seg, ck FROM lines WHERE ck IS NOT NULL
)
SELECT seg,
       (SELECT SUM(amt) FROM lines AS l WHERE l.seg IS NOT DISTINCT FROM g.seg) AS sales,
       NULLIF((SELECT COUNT(*) FROM custs AS c WHERE c.seg IS NOT DISTINCT FROM g.seg), 0) AS customers
FROM (SELECT DISTINCT seg FROM lines) AS g
ORDER BY seg NULLS FIRST
