SELECT "Line Number", SUM(Quantity * "Unit Cost") AS v FROM Sales
WHERE StoreKey IN ('PAR-01', 'PAR-02') OR NOT (COALESCE(Quantity, 0) = 0) GROUP BY "Line Number"
