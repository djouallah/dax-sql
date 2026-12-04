SELECT o.Title, f."Line Number", NULLIF(COUNT(*), 0) AS v FROM Sales AS f LEFT JOIN Employee AS o ON f.EmployeeKey = o.EmployeeKey GROUP BY o.Title, f."Line Number"
