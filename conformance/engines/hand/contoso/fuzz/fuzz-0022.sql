-- Products priced 800 and red or blue (none): quantity*2 + rows*2 + distinct customers.
WITH p AS (SELECT * FROM Product WHERE Price = 800 AND Color IN ('Red', 'Blue')),
q AS (SELECT sum(s.Qty) AS v FROM Sales s WHERE s.ProductKey IN (SELECT ProductKey FROM p)),
n AS (SELECT nullif(count(*), 0) AS v FROM p),
dc AS (SELECT count(DISTINCT Customer) AS v FROM Customer)
SELECT coalesce(q.v * 2, 0) + coalesce(n.v * 2, 0) + dc.v FROM q, n, dc
