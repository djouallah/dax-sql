SELECT EmployeeKey, CAST(COUNT(DISTINCT ProductKey) AS DOUBLE) / NULLIF((SUM(Quantity * "Net Price") / NULLIF(COUNT(DISTINCT "Order Number"), 0)), 0) AS r FROM Sales GROUP BY EmployeeKey
