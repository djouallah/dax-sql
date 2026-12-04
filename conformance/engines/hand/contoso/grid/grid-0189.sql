SELECT ShipDate, count(*) FROM Sales WHERE coalesce(OrderDate, DATE '1899-12-30') <> DATE '2024-07-01' GROUP BY ShipDate
