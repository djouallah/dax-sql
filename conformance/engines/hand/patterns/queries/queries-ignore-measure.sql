-- Country x year pairs with sales; the budget (by year only: Budget does not meet Customer) beside.
WITH s AS (SELECT c.Country, d.Year, sum(x.Quantity * x."Net Price") AS sales
           FROM Sales x JOIN Customer c ON c.CustomerKey = x.CustomerKey JOIN "Date" d ON d.Date = x."Order Date" GROUP BY ALL),
b AS (SELECT y.Year, sum(Budget) AS budget FROM Budget JOIN (SELECT DISTINCT Year, YearMonth FROM "Date") y USING (YearMonth) GROUP BY ALL)
SELECT s.Country, s.Year, s.sales, b.budget
FROM s LEFT JOIN b ON b.Year = s.Year
WHERE s.sales IS NOT NULL
ORDER BY s.Country, s.Year
