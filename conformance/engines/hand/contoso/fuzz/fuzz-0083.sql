-- The customer(s) with the most sales rows.
WITH r AS (SELECT c.Customer, count(*) AS n FROM Sales s JOIN Customer c ON c.CustomerKey = s.CustomerKey GROUP BY c.Customer)
SELECT Customer, n FROM r QUALIFY rank() OVER (ORDER BY n DESC) <= 1
