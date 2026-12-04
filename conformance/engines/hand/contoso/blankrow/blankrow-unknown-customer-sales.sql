-- Sales by customer name; the unmatched customer keys under the blank row.
SELECT c.Customer, sum(s.Amount)
FROM Sales s LEFT JOIN Customer c ON c.CustomerKey = s.CustomerKey
GROUP BY c.Customer
