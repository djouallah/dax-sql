-- Sales and orders by year and month, from July 2023 on.
SELECT d.Year, d.Month, sum(s.Quantity * s."Net Price"), count(DISTINCT s."Order Number")
FROM Sales s JOIN "Date" d ON d.Date = s."Order Date"
WHERE (d.Year, d.Month) >= (2023, 7)
GROUP BY d.Year, d.Month ORDER BY d.Year, d.Month
