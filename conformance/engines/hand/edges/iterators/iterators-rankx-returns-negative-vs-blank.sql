-- ALL(Customer[CustomerKey]) (with Customer's blank row: the unknown and NULL customer keys) with
-- the sum of its negative quantities (blank with no returns); RANKX over the same keys, dense
-- ascending and skip descending, a blank compared as 0 (above every negative).
WITH s AS (
  SELECT CASE WHEN x.CustomerKey IN (SELECT CustomerKey FROM Customer) THEN x.CustomerKey END AS ck, x.Quantity
  FROM Sales x),
c AS (
  SELECT k.ck, (SELECT SUM(Quantity) FROM s WHERE s.ck IS NOT DISTINCT FROM k.ck AND s.Quantity < 0) AS ret
  FROM (SELECT CustomerKey AS ck FROM Customer UNION ALL SELECT NULL) k)
SELECT ck, ret,
  DENSE_RANK() OVER (ORDER BY COALESCE(ret, 0) ASC),
  RANK() OVER (ORDER BY COALESCE(ret, 0) DESC)
FROM c
ORDER BY ck NULLS FIRST
