SELECT o.ParentEmployeeKey, SUM(f.Quantity) AS v FROM Sales AS f LEFT JOIN Employee AS o ON f.EmployeeKey = o.EmployeeKey WHERE f.CurrencyCode = 'EUR' GROUP BY o.ParentEmployeeKey
