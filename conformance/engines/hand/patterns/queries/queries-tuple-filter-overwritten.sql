-- Sales of December 2023 and January 2024, by year: the group-by year does not replace the filter table's year in SUMMARIZECOLUMNS.
SELECT d.Year, sum(s.Quantity * s."Net Price")
FROM Sales s JOIN "Date" d ON d.Date = s."Order Date"
WHERE (d.Year = 2023 AND d.Month = 12) OR (d.Year = 2024 AND d.Month = 1)
GROUP BY d.Year ORDER BY d.Year
