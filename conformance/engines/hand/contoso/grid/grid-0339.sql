SELECT d.Year, sum(s.Qty) FROM Sales s LEFT JOIN "Date" d ON s.ShipDate = d.Date WHERE s.Amount < 800 GROUP BY d.Year
