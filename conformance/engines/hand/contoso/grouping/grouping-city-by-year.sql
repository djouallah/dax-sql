SELECT c.City, d.Year, sum(s.Amount) AS s
FROM Sales s LEFT JOIN Customer c ON c.CustomerKey = s.CustomerKey
LEFT JOIN "Date" d ON d."Date" = s.OrderDate
GROUP BY c.City, d.Year HAVING sum(s.Amount) IS NOT NULL
