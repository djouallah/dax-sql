SELECT ShipDate, sum(Amount) * 2, sum(Amount) + 1, coalesce(sum(Amount), 0) FROM Sales GROUP BY ShipDate
