SELECT d.Quarter, sum(s.Qty) FROM Sales s LEFT JOIN "Date" d ON s.OrderDate = d.Date GROUP BY d.Quarter
