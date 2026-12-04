SELECT DISTINCT d.Year, d.Month FROM Sales s JOIN "Date" d ON d.Date = s.OrderDate
WHERE d.Year > 2023 OR (d.Year = 2023 AND d.Month > 6)
ORDER BY 1, 2
