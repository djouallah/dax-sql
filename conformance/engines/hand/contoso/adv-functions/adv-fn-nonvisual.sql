-- NONVISUAL: the year filter keeps only 2024's row; ALLSELECTED does not see it: all sales
SELECT d.Year, sum(s.Amount),
  (SELECT sum(s2.Amount) FROM Sales s2 JOIN "Date" d2 ON s2.OrderDate = d2."Date")
FROM Sales s JOIN "Date" d ON s.OrderDate = d."Date"
WHERE d.Year IN (2024)
GROUP BY d.Year ORDER BY d.Year
