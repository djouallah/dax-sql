SELECT o.Title, NULLIF(COUNT(DISTINCT f.ProductKey), 0) AS v FROM Sales AS f LEFT JOIN Employee AS o ON f.EmployeeKey = o.EmployeeKey WHERE f."Line Number" < 3 GROUP BY o.Title
