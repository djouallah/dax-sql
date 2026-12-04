SELECT d.Quarter, count(*) AS v FROM Sales s JOIN "Date" d ON s.OrderDate = d."Date" WHERE d.Year < 2024 GROUP BY d.Quarter
