-- weekdays only (Weekend = false): Sales Amount and Lines per Day Name/Weekday
SELECT d."Day Name", d.Weekday, SUM(s.Quantity * s."Unit Price"), COUNT(*)
FROM Sales AS s JOIN "Date" AS d ON d."Date" = s."Order Date"
WHERE NOT d.Weekend
GROUP BY d."Day Name", d.Weekday
ORDER BY d.Weekday, lower(d."Day Name")
