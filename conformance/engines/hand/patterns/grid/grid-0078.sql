SELECT EmployeeKey, SUM(Quantity * "Unit Cost") AS v FROM Sales WHERE NOT (CurrencyCode = 'AUD') AND "Delivery Date" < DATE '2024-06-28' GROUP BY EmployeeKey
