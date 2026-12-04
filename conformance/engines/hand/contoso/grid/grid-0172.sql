SELECT ShipDate, sum(Amount) FROM Sales GROUP BY ShipDate ORDER BY ShipDate NULLS FIRST
