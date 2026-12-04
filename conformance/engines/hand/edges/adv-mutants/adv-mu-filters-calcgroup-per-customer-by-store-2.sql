-- the item on Sales Amount per store (Store's blank row: unmatched keys) summed, either way; and on
-- the total: sales divided by the distinct nonblank customer keys
WITH s AS (
  SELECT st.StoreKey AS sk, s.CustomerKey, s.Quantity * s."Unit Price" AS amt
  FROM Sales s LEFT JOIN Store st ON st.StoreKey = s.StoreKey
),
per AS (
  SELECT sk, CASE WHEN COUNT(DISTINCT CustomerKey) > 0 THEN SUM(amt) / COUNT(DISTINCT CustomerKey) END AS v
  FROM s GROUP BY sk
)
SELECT (SELECT SUM(v) FROM per), (SELECT SUM(v) FROM per),
  (SELECT CASE WHEN COUNT(DISTINCT CustomerKey) > 0 THEN SUM(amt) / COUNT(DISTINCT CustomerKey) END FROM s)
