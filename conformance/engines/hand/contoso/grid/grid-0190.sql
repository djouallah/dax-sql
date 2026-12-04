SELECT ShipDate, sum(Qty) FROM Sales WHERE coalesce(Qty, 0) BETWEEN 1 AND 2 AND coalesce(ShipDate, DATE '1899-12-30') >= DATE '2023-01-20' GROUP BY ShipDate
