-- Role Paris: the Paris customers, their sales, the count of Paris customers, and all Paris sales.
WITH cu AS (SELECT * FROM Customer WHERE City = 'Paris'),
ps AS (SELECT s.* FROM Sales s WHERE s.CustomerKey IN (SELECT CustomerKey FROM cu))
SELECT c.Customer, (SELECT sum(Amount) FROM ps WHERE ps.CustomerKey IN (SELECT CustomerKey FROM cu k WHERE k.Customer = c.Customer)), (SELECT count(*) FROM cu), (SELECT sum(Amount) FROM ps)
FROM (SELECT DISTINCT Customer FROM cu) c ORDER BY c.Customer
