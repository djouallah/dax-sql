-- Sales of customers whose Region (Paris or Other by City) is Other; the blank row's Region is blank.
SELECT sum(s.Amount) FROM Sales s JOIN Customer c ON c.CustomerKey = s.CustomerKey
WHERE (CASE WHEN c.City = 'Paris' THEN 'Paris' ELSE 'Other' END) = 'Other'
