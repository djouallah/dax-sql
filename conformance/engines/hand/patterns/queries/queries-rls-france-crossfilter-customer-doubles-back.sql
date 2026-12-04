-- Role France on Customer: French customers' lines only. By French city: sales, customers, and
-- through CROSSFILTER BOTH from Sales, the customers with sales.
WITH k AS (SELECT * FROM Customer WHERE Country = 'France'),
s AS (SELECT s.*, k.City FROM Sales s JOIN k ON k.CustomerKey = s.CustomerKey)
SELECT c.City,
  (SELECT sum(Quantity * "Net Price") FROM s WHERE s.City = c.City),
  (SELECT count(*) FROM k WHERE k.City = c.City),
  (SELECT nullif(count(*), 0) FROM k WHERE k.City = c.City AND k.CustomerKey IN (SELECT CustomerKey FROM s))
FROM (SELECT DISTINCT City FROM k) c ORDER BY c.City
