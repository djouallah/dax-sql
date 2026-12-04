SELECT d.Quarter, count(*) AS v FROM Sales s LEFT JOIN "Date" d ON s.OrderDate = d."Date" GROUP BY d.Quarter
