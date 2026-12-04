-- Sales rows grouped by city-color and order year.
SELECT c.City || '-' || p.Color AS cc, d.Year, sum(s.Amount), count(*) FROM Sales s
JOIN Customer c ON c.CustomerKey = s.CustomerKey JOIN Product p ON p.ProductKey = s.ProductKey
JOIN "Date" d ON d.Date = s.OrderDate GROUP BY ALL ORDER BY cc, d.Year
