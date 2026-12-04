-- Two items selected: the measure as it is, in 2024.
SELECT sum(s.Amount) FROM Sales s JOIN "Date" d ON d.Date = s.OrderDate WHERE d.Year = 2024
