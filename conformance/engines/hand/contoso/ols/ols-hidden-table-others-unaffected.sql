-- Sales Amount by product name and year; the role hides Returns only, which these do not touch.
SELECT p.Name, d.Year, sum(s.Amount) AS s
FROM Sales s
LEFT JOIN Product p ON p.ProductKey = s.ProductKey
LEFT JOIN "Date" d ON d.Date = s.OrderDate
GROUP BY p.Name, d.Year
HAVING sum(s.Amount) IS NOT NULL
ORDER BY p.Name NULLS FIRST, d.Year NULLS FIRST
