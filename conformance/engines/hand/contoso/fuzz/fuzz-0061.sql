-- Per year: the smallest amount of Jersey's and Mountain Bike's sales.
SELECT d."Year", min(s.Amount)
FROM Sales s JOIN "Date" d ON d."Date" = s.OrderDate JOIN Product p ON p.ProductKey = s.ProductKey
WHERE p.Name IN ('Jersey', 'Mountain Bike')
GROUP BY d."Year"
