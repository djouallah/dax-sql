-- per color, under the Retail/Online segment filter: sales and customers of those segments; with
-- REMOVEFILTERS(Customer[Segment]) every customer (and the unmatched keys' sales) of the color
WITH c AS (SELECT DISTINCT Color FROM Product UNION SELECT NULL),
s AS (
  SELECT p.Color, s.CustomerKey, k.Segment, s.Quantity * s."Unit Price" AS amt
  FROM Sales s
  LEFT JOIN Product p ON p.ProductKey = s.ProductKey
  LEFT JOIN Customer k ON k.CustomerKey = s.CustomerKey
),
m AS (
  SELECT c.Color,
    (SELECT SUM(amt) FROM s WHERE s.Color IS NOT DISTINCT FROM c.Color AND lower(s.Segment) IN ('retail', 'online')) AS sales,
    (SELECT SUM(amt) FROM s WHERE s.Color IS NOT DISTINCT FROM c.Color) AS sales_all,
    (SELECT NULLIF(COUNT(*), 0) FROM Customer k WHERE lower(k.Segment) IN ('retail', 'online') AND k.CustomerKey IN
       (SELECT CustomerKey FROM s WHERE s.Color IS NOT DISTINCT FROM c.Color)) AS n,
    (SELECT NULLIF(COUNT(*), 0) FROM Customer k WHERE k.CustomerKey IN
       (SELECT CustomerKey FROM s WHERE s.Color IS NOT DISTINCT FROM c.Color)) AS n_all
  FROM c
)
SELECT * FROM m WHERE sales IS NOT NULL OR sales_all IS NOT NULL OR n IS NOT NULL OR n_all IS NOT NULL
ORDER BY Color NULLS FIRST
