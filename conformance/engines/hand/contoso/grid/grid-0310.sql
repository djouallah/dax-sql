-- Sales rows whose ShipDate is a date of the Date table, Qty not blank, by the date's quarter
SELECT d.Quarter, sum(s.Qty) FROM Sales s JOIN "Date" d ON s.ShipDate = d."Date" WHERE s.Qty IS NOT NULL GROUP BY d.Quarter
