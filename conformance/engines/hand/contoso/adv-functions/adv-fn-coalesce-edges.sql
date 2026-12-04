SELECT coalesce(NULL, NULL) IS NULL,
       coalesce(NULL, 0, 5),
       coalesce('', 'x'),
       coalesce((SELECT sum(s.Amount) FROM Sales s JOIN "Date" d ON d.Date = s.OrderDate WHERE d.Year = 2020), -1)
