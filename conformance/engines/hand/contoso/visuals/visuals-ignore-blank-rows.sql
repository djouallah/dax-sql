-- (Name, Year) with sales; All Sales is every sale's total.
SELECT p.Name, d.Year, sum(s.Amount), (SELECT sum(Amount) FROM Sales)
FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey JOIN "Date" d ON d.Date = s.OrderDate
GROUP BY p.Name, d.Year
ORDER BY p.Name, d.Year
