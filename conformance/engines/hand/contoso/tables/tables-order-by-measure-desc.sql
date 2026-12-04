-- Per customer (unmatched sales: the blank customer) its sales, largest first, then by customer.
SELECT c.Customer, sum(s.Amount) AS s
FROM Sales s LEFT JOIN Customer c ON c.CustomerKey = s.CustomerKey
GROUP BY c.Customer
ORDER BY s DESC, c.Customer NULLS FIRST
