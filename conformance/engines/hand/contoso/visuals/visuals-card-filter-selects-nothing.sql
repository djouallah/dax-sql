-- Year 2030 holds no date: both measures blank, still one row.
SELECT (SELECT sum(s.Amount) FROM Sales s JOIN "Date" d ON d.Date = s.OrderDate WHERE d.Year = 2030),
       (SELECT nullif(count(*), 0) FROM Sales s JOIN "Date" d ON d.Date = s.OrderDate WHERE d.Year = 2030)
