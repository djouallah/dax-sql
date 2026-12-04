SELECT d.Year, count(*) FROM Sales s JOIN "Date" d ON s.OrderDate = d.Date WHERE s.Amount IS NOT NULL GROUP BY d.Year
