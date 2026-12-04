SELECT ShipDate, sum(Qty) FROM Sales WHERE coalesce(CustomerKey, 0) <> 1 OR Qty IS NOT NULL GROUP BY ShipDate
