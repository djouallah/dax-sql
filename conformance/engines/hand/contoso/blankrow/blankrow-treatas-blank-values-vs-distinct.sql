-- t: the blank city's sales (customer key unmatched); VALUES keeps the blank row (every sale), DISTINCT
-- only the cities (the matched sales).
SELECT (SELECT sum(s.Amount) FROM Sales s LEFT JOIN Customer c ON c.CustomerKey = s.CustomerKey WHERE c.City IS NULL),
       true,
       (SELECT sum(Amount) FROM Sales),
       (SELECT sum(s.Amount) FROM Sales s JOIN Customer c ON c.CustomerKey = s.CustomerKey WHERE c.City IS NOT NULL)
