-- Per customer: the smallest quantity of a sale.
WITH g AS (SELECT DISTINCT Customer FROM Customer UNION SELECT NULL),
r AS (SELECT g.Customer, (SELECT min(s.Qty) FROM Sales s JOIN Customer c ON c.CustomerKey = s.CustomerKey WHERE c.Customer = g.Customer) AS m0 FROM g)
SELECT * FROM r WHERE m0 IS NOT NULL
