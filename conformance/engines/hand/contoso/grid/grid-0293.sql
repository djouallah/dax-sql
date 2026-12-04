SELECT d.Quarter, count(*) AS v FROM Sales s LEFT JOIN "Date" d ON s.OrderDate = d."Date"
WHERE s.OrderDate >= DATE '2023-01-15' AND s.OrderDate <= DATE '2023-12-30' GROUP BY d.Quarter
