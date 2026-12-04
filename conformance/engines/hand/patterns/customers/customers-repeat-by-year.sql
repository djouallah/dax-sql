-- By year: buyers, buyers with more than one order, and their share.
WITH c AS (
  SELECT d."Year" AS y, s.CustomerKey, count(DISTINCT s."Order Number") AS n
  FROM Sales s JOIN "Date" d ON d."Date" = s."Order Date" GROUP BY ALL),
m AS (SELECT y, count(*) AS cust, nullif(count(*) FILTER (WHERE n > 1), 0) AS rep FROM c GROUP BY y)
SELECT y, cust, rep, rep / cust FROM m ORDER BY y
