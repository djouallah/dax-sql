-- The rows come from CALCULATETABLE with USERELATIONSHIP(ShipDate): both RELATEDs give the ship date's year.
SELECT s.*, sh.Year, sh.Year FROM Sales s LEFT JOIN "Date" sh ON sh.Date = s.ShipDate
ORDER BY s.OrderDate
