-- The Retail role on Customer: only Retail customers and their sales (unknown and NULL customer
-- keys hidden). By Store[Store] (with Store's blank row: unknown store keys); the store filters
-- Customer back over the both-directions relationship. Lines, distinct customers, the average
-- Sales Amount over the store's customers, the customers above 1000, and the customer rows.
WITH s AS (
  SELECT st.Store, x.CustomerKey, x.Quantity * x."Unit Price" AS amt
  FROM Sales x JOIN Customer c ON c.CustomerKey = x.CustomerKey
  LEFT JOIN Store st ON st.StoreKey = x.StoreKey
  WHERE c.Segment = 'Retail'),
pc AS (SELECT Store, CustomerKey, SUM(amt) AS amt, COUNT(*) AS lines FROM s GROUP BY Store, CustomerKey),
stores AS (SELECT DISTINCT Store FROM Store UNION SELECT NULL)
SELECT k.Store,
  SUM(pc.lines),
  NULLIF(COUNT(pc.CustomerKey), 0),
  NULLIF(COUNT(pc.CustomerKey), 0),
  AVG(pc.amt),
  AVG(pc.amt),
  NULLIF(COUNT(*) FILTER (WHERE pc.amt > 1000), 0),
  NULLIF(COUNT(pc.CustomerKey), 0)
FROM stores k JOIN pc ON pc.Store IS NOT DISTINCT FROM k.Store
GROUP BY k.Store
ORDER BY k.Store COLLATE en_us NULLS FIRST
