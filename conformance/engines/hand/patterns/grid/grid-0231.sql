SELECT o.ParentEmployeeKey, f.EmployeeKey, SUM(f.Quantity * f."Net Price") AS v FROM Sales AS f LEFT JOIN Employee AS o ON f.EmployeeKey = o.EmployeeKey GROUP BY o.ParentEmployeeKey, f.EmployeeKey
