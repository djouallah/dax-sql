-- Customers of France and Germany: sales, and the running total over customer names within the country.
WITH c AS (SELECT CustomerKey, Customer, Country FROM Customer WHERE Country IN ('France', 'Germany')),
cs AS (SELECT c.Country, c.Customer, (SELECT sum(Quantity * "Net Price") FROM Sales s WHERE s.CustomerKey = c.CustomerKey) AS amt FROM c),
r AS (SELECT Country, Customer, amt, sum(amt) OVER (PARTITION BY Country ORDER BY Customer) AS cum FROM cs)
SELECT * FROM r WHERE amt IS NOT NULL OR cum IS NOT NULL ORDER BY Country, Customer
