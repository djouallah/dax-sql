-- Within the year to date of the last date (the last year), per quarter: the average quantity, rounded twice.
SELECT d.Quarter, round(round(avg(s.Qty), 2), 1)
FROM Sales s JOIN "Date" d ON d."Date" = s.OrderDate
WHERE d."Year" = (SELECT "Year" FROM "Date" ORDER BY "Date" DESC LIMIT 1)
GROUP BY d.Quarter
