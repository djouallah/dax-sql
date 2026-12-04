-- Map by Country and City for 2024: sales, customers, average order value.
SELECT c.Country, c.City, sum(s.Quantity * s."Net Price") AS amt, count(DISTINCT s.CustomerKey),
       sum(s.Quantity * s."Net Price") / count(DISTINCT s."Order Number")
FROM Sales s JOIN Customer c USING (CustomerKey) JOIN "Date" d ON d."Date" = s."Order Date"
WHERE d.Year = 2024
GROUP BY c.Country, c.City
ORDER BY amt DESC, c.Country, c.City
