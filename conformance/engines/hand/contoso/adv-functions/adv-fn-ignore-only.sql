-- every expression ignored: every customer (and Customer's blank row, the one side of Sales), its sales
WITH c AS (SELECT DISTINCT Customer FROM Customer UNION ALL SELECT NULL)
SELECT c.Customer,
  (SELECT sum(s.Amount) FROM Sales s JOIN Customer cu USING (CustomerKey) WHERE cu.Customer = c.Customer)
  AS sales
FROM c ORDER BY 1 NULLS FIRST
