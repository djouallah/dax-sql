SELECT EmployeeKey, CAST(SUM(Quantity * "Net Price") AS DOUBLE) / NULLIF(COUNT(DISTINCT "Order Number"), 0) AS r FROM Sales GROUP BY EmployeeKey
