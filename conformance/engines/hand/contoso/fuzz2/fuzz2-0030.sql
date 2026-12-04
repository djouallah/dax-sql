-- Per customer: the quantity; the 4 highest (ties kept).
WITH r AS (SELECT c.Customer, sum(s.Qty) AS m0 FROM Sales s JOIN Customer c ON c.CustomerKey = s.CustomerKey GROUP BY c.Customer)
SELECT * FROM r QUALIFY rank() OVER (ORDER BY m0 DESC) <= 4
