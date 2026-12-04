SELECT d.Date, sum(s.Amount)
FROM Sales s JOIN "Date" d ON d.Date = s.OrderDate
GROUP BY d.Date ORDER BY d.Date
