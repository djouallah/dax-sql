-- the Retail role: only the sales of Retail customers; by Product[Brand] (Product's blank row, for
-- sales of unknown products, in the blank brand): sales, Per Customer of Sales Amount and Margin
-- (over the brand's customers), and the products of the brand
WITH b AS (SELECT DISTINCT Brand FROM Product UNION SELECT NULL),
f AS (
  SELECT p.Brand, x.CustomerKey, x.Quantity * x."Unit Price" AS amt, x.Quantity * x."Unit Cost" AS cost
  FROM Sales x JOIN Customer c ON c.CustomerKey = x.CustomerKey
  LEFT JOIN Product p ON p.ProductKey = x.ProductKey
  WHERE c.Segment = 'Retail'),
pr AS (SELECT Brand FROM Product),
m AS (
  SELECT b.Brand,
    (SELECT SUM(amt) FROM f WHERE f.Brand IS NOT DISTINCT FROM b.Brand) AS sa,
    (SELECT SUM(cost) FROM f WHERE f.Brand IS NOT DISTINCT FROM b.Brand) AS tc,
    (SELECT COUNT(DISTINCT CustomerKey) FROM f WHERE f.Brand IS NOT DISTINCT FROM b.Brand) AS cnb,
    (SELECT NULLIF(COUNT(*), 0) FROM pr WHERE pr.Brand IS NOT DISTINCT FROM b.Brand) AS products
  FROM b),
r AS (
  SELECT Brand, sa, sa / NULLIF(cnb, 0) AS pc,
    CASE WHEN sa IS NULL AND tc IS NULL THEN NULL ELSE (COALESCE(sa, 0) - COALESCE(tc, 0)) / NULLIF(cnb, 0) END AS mpc,
    products
  FROM m)
SELECT * FROM r WHERE sa IS NOT NULL OR pc IS NOT NULL OR mpc IS NOT NULL OR products IS NOT NULL
ORDER BY Brand NULLS FIRST
