SELECT DISTINCT d.Year, d.Month FROM Sales s JOIN "Date" d ON d.Date = s.OrderDate
WHERE d.Year < 2024 OR (d.Year = 2024 AND d.Month <= 2)
ORDER BY 1, 2
