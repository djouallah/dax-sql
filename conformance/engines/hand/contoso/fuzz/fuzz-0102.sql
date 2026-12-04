-- Per customer: the average sale and the orders over 100.
SELECT c.Customer, round(avg(s.Amount), 4) AS m0, NULLIF(count(*) FILTER (WHERE s.Amount > 100), 0) AS m1
FROM Sales s JOIN Customer c ON c.CustomerKey = s.CustomerKey
GROUP BY c.Customer
