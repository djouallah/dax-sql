-- Sales Amount by currency and title, products whose color is not Yellow; no Date filter, so the
-- delivery-date relationship changes nothing.
SELECT c.Currency, e.Title, sum(s.Quantity * s."Net Price") AS m0
FROM Sales s
JOIN Currency c ON c.CurrencyCode = s.CurrencyCode
JOIN Employee e ON e.EmployeeKey = s.EmployeeKey
JOIN Product p ON p.ProductKey = s.ProductKey
WHERE p.Color IS DISTINCT FROM 'Yellow'
GROUP BY c.Currency, e.Title
