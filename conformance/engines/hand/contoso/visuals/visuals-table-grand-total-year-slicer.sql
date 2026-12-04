SELECT p.Name, grouping(p.Name) = 1 AS gt, sum(s.Amount), sum(s.Qty)
FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey JOIN "Date" d ON d.Date = s.OrderDate
WHERE d.Year = 2024
GROUP BY ROLLUP (p.Name)
ORDER BY gt DESC, p.Name
