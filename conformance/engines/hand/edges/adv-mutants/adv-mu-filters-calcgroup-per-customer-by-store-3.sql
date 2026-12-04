-- two items selected: none applies. Per store key (Store's blank row: unmatched keys): the plain
-- measures; DISTINCTCOUNT counts a blank customer key, DISTINCTCOUNTNOBLANK does not
WITH s AS (
  SELECT st.StoreKey AS sk, s.CustomerKey, s.Quantity, s.Quantity * s."Unit Price" AS amt, s.Quantity * s."Unit Cost" AS cost
  FROM Sales s LEFT JOIN Store st ON st.StoreKey = s.StoreKey
),
a AS (
  SELECT sk, SUM(amt) AS amt, SUM(cost) AS cost, SUM(Quantity) AS q, COUNT(*) AS lines,
    COUNT(DISTINCT CustomerKey) + MAX(CASE WHEN CustomerKey IS NULL THEN 1 ELSE 0 END) AS cust,
    NULLIF(COUNT(DISTINCT CustomerKey), 0) AS cust_nb
  FROM s GROUP BY sk
)
SELECT sk, amt,
  CASE WHEN amt IS NULL AND cost IS NULL THEN NULL ELSE COALESCE(amt, 0) - COALESCE(cost, 0) END,
  q,
  CASE WHEN COALESCE(amt, 0) <> 0 THEN (COALESCE(amt, 0) - COALESCE(cost, 0)) / amt END,
  lines, cust, cust_nb
FROM a
ORDER BY sk NULLS FIRST
