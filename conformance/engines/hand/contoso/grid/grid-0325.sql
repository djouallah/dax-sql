SELECT d."Month", count(DISTINCT s.CustomerKey) FROM Sales s JOIN "Date" d ON s.ShipDate = d."Date" WHERE d.Quarter IN (1, 1) GROUP BY d."Month"
