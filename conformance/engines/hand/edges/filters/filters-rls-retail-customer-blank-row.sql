-- Retail role: Customer's rows are the Retail customers; the role filters Sales through the
-- relationship, so the lines of unknown and NULL customer keys (the blank row, not Retail) are gone,
-- and neither ALL(Customer) nor CROSSFILTER NONE lifts it. Lines, the same with ALL(Customer) and with CROSSFILTER NONE,
-- the unknown and NULL customers' lines, customers counted, Customer rows and keys, and the
-- average sales over the visible customer keys
WITH vc AS (SELECT * FROM Customer WHERE lower(Segment) = 'retail'),
s AS (
  SELECT s.*, s.Quantity * s."Unit Price" AS amt FROM Sales AS s JOIN vc ON vc.CustomerKey = s.CustomerKey
),
per AS (
  SELECT vc.CustomerKey, (SELECT SUM(amt) FROM s WHERE s.CustomerKey = vc.CustomerKey) AS amt FROM vc
)
SELECT
  (SELECT NULLIF(COUNT(*), 0) FROM s),
  (SELECT NULLIF(COUNT(*), 0) FROM s),
  (SELECT NULLIF(COUNT(*), 0) FROM s),
  (SELECT NULLIF(COUNT(*), 0) FROM s WHERE CustomerKey = 500),
  (SELECT NULLIF(COUNT(*), 0) FROM s WHERE CustomerKey IS NULL),
  (SELECT NULLIF(COUNT(DISTINCT CustomerKey) + MAX(CASE WHEN CustomerKey IS NULL THEN 1 ELSE 0 END), 0) FROM s),
  (SELECT NULLIF(COUNT(DISTINCT CustomerKey), 0) FROM s),
  (SELECT NULLIF(COUNT(*), 0) FROM vc),
  (SELECT NULLIF(COUNT(DISTINCT CustomerKey), 0) FROM vc),
  (SELECT NULLIF(COUNT(DISTINCT CustomerKey), 0) FROM vc),
  (SELECT AVG(amt) FROM per)
