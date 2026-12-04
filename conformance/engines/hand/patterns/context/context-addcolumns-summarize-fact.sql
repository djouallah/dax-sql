-- The year x country pairs Sales holds, with their sales and distinct customers.
SELECT d.Year, c.Country, sum(s.Quantity * s."Net Price"), count(DISTINCT s.CustomerKey)
FROM Sales s JOIN "Date" d ON d.Date = s."Order Date" JOIN Customer c ON c.CustomerKey = s.CustomerKey
GROUP BY d.Year, c.Country
ORDER BY d.Year, c.Country
