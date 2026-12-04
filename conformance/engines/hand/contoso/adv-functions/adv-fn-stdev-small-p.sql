SELECT stddev_pop(s.Amount) FROM Sales s JOIN "Date" d ON d.Date = s.OrderDate WHERE s.ProductKey = 2 AND d.Year = 2023
