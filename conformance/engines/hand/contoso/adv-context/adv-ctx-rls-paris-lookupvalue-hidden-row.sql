-- Role Paris: Customer holds the Paris customers only.
WITH c AS (SELECT * FROM Customer WHERE City = 'Paris')
SELECT (SELECT max(City) FROM c WHERE Customer = 'Bob'),
       (SELECT max(City) FROM c WHERE Customer = 'Alice'),
       (SELECT max(CustomerKey) FROM c),
       (SELECT string_agg(City, ',') FROM (SELECT DISTINCT City FROM c))
