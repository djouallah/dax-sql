WITH x AS (SELECT d.Date, d.Year, s.Amount FROM Sales s JOIN "Date" d ON d.Date = s.OrderDate)
SELECT (SELECT sum(Amount) FROM x WHERE Date >= DATE '2024-01-01'), (SELECT sum(Amount) FROM x WHERE Date <= DATE '2023-12-31'),
       (SELECT sum(Amount) FROM x WHERE Year = 2024)
