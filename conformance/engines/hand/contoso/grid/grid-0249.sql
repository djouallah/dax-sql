SELECT d.Year, sum(s.Qty) FROM Sales s JOIN "Date" d ON s.OrderDate = d.Date WHERE d.Month >= 10 GROUP BY d.Year
