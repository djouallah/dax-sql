-- every Sales row, its ShipDate's year (blank when the date is not in the Date table)
SELECT d."Year", sum(s.Qty) FROM Sales s LEFT JOIN "Date" d ON s.ShipDate = d."Date" GROUP BY d."Year"
