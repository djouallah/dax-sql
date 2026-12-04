-- Customers grouped by a generation computed from Birth Year (a blank year counts as 0, before 1980).
WITH c AS (
  SELECT CustomerKey, CASE WHEN coalesce("Birth Year", 0) < 1980 THEN 'Before 1980' ELSE '1980 or later' END AS gen
  FROM Customer
)
SELECT c.gen, count(*), (SELECT sum(s.Quantity * s."Net Price") FROM Sales s JOIN c c2 ON c2.CustomerKey = s.CustomerKey WHERE c2.gen = c.gen)
FROM c
GROUP BY c.gen
