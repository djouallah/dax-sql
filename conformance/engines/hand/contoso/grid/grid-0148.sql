SELECT ShipDate, count(*) AS v FROM Sales GROUP BY ShipDate ORDER BY v DESC, ShipDate NULLS FIRST
