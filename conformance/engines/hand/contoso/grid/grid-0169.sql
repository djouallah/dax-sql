SELECT sum(Amount) FROM Sales WHERE coalesce(ShipDate, DATE '1899-12-30') <> DATE '2024-03-02'
