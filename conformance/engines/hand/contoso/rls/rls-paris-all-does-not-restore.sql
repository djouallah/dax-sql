-- The role keeps Paris customers; ALL(Customer) cannot bring the others back.
WITH c AS (SELECT * FROM Customer WHERE City = 'Paris'),
s AS (SELECT s.* FROM Sales s JOIN c ON c.CustomerKey = s.CustomerKey)
SELECT (SELECT sum(Amount) FROM s) AS s, (SELECT sum(Amount) FROM s) AS a, (SELECT count(*) FROM c) AS n
