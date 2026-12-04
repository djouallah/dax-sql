-- Per month, category and year: the quantity.
SELECT d.Month, c.Category, d.Year, sum(s.Qty)
FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey JOIN Category c ON c.CategoryKey = p.CategoryKey
JOIN "Date" d ON d."Date" = s.OrderDate
GROUP BY ALL
