-- Role Paris: Sales holds the Paris customers' rows whatever the query's filters.
WITH ps AS (SELECT s.* FROM Sales s JOIN Customer c ON c.CustomerKey = s.CustomerKey AND c.City = 'Paris')
SELECT sum(Amount), sum(Amount), sum(Amount), sum(Amount), count(*) FROM ps
