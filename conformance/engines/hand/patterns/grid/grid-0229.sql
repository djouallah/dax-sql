SELECT o.ParentEmployeeKey, SUM(f.Quantity) AS v FROM Sales AS f LEFT JOIN Employee AS o ON f.EmployeeKey = o.EmployeeKey WHERE COALESCE(o.Employee, '') <> 'Dev Patel' GROUP BY o.ParentEmployeeKey
