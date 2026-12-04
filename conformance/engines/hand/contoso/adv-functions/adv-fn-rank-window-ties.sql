-- ALL(Customer[Customer]) has the blank row (Customer is on the one side of Sales); blanks sort first ascending, last where asked
WITH c AS (SELECT Customer, max(City) AS city FROM (SELECT Customer, City FROM Customer UNION ALL SELECT NULL, NULL) GROUP BY Customer),
s AS (SELECT c.Customer, sum(s.Amount) AS amt FROM Sales s JOIN Customer c ON c.CustomerKey = s.CustomerKey GROUP BY c.Customer),
v AS (SELECT c.Customer, c.city, s.amt FROM c LEFT JOIN s ON s.Customer = c.Customer)
SELECT Customer,
  rank() OVER (ORDER BY city ASC NULLS FIRST),
  dense_rank() OVER (ORDER BY city ASC NULLS FIRST),
  dense_rank() OVER (ORDER BY amt DESC NULLS LAST)
FROM v ORDER BY Customer NULLS FIRST
