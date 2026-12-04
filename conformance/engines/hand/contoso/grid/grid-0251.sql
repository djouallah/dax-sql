SELECT d.Quarter, s.ProductKey, count(DISTINCT s.CustomerKey) FROM Sales s LEFT JOIN "Date" d ON s.OrderDate = d.Date GROUP BY d.Quarter, s.ProductKey
