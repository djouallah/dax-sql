-- Role Paris: Customer holds Paris customers; their sales only.
WITH c AS (SELECT c.CustomerKey, (SELECT sum(Amount) FROM Sales s WHERE s.CustomerKey = c.CustomerKey) AS v FROM Customer c WHERE c.City = 'Paris')
SELECT max(v), nullif(count(v), 0), max(v) FROM c
