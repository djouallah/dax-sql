-- Over Customer's rows: each customer's sales (blank for none, skipped by MIN/MAX/AVERAGE);
-- without the transition every row sees the whole Sales table.
WITH c AS (SELECT c.CustomerKey, (SELECT sum(Amount) FROM Sales s WHERE s.CustomerKey = c.CustomerKey) AS v FROM Customer c)
SELECT max(v), min(v), min(v), (SELECT sum(Amount) FROM Sales), avg(v) FROM c
