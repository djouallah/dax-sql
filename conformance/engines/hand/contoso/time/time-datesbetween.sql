-- Sales ordered on the date table's days from 2024-01-01 through 2024-02-29.
SELECT sum(s.Amount) FROM Sales s JOIN "Date" d ON d."Date" = s.OrderDate
WHERE CAST(d."Date" AS DATE) BETWEEN DATE '2024-01-01' AND DATE '2024-02-29'
