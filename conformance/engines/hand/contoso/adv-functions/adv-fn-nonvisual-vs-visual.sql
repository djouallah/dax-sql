-- the year filter is visual: ALLSELECTED keeps it
SELECT d.Year, sum(s.Amount),
  (SELECT sum(s2.Amount) FROM Sales s2 JOIN "Date" d2 ON s2.OrderDate = d2."Date" WHERE d2.Year IN (2024))
FROM Sales s JOIN "Date" d ON s.OrderDate = d."Date"
WHERE d.Year IN (2024)
GROUP BY d.Year ORDER BY d.Year
