SELECT ShipDate, sum(Amount) FROM Sales WHERE ShipDate IS NOT NULL GROUP BY ShipDate
