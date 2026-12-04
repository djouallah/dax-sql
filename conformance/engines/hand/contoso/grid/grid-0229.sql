SELECT d.Year, s.ShipDate, count(*) FROM Sales s JOIN "Date" d ON s.OrderDate = d.Date GROUP BY d.Year, s.ShipDate
