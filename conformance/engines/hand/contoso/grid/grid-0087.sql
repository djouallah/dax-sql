SELECT ShipDate, CustomerKey, count(DISTINCT CustomerKey) FROM Sales GROUP BY ShipDate, CustomerKey
