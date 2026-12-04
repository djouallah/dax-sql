SELECT o.Title, NULLIF(COUNT(DISTINCT f.ProductKey), 0) AS v FROM Sales AS f LEFT JOIN Employee AS o ON f.EmployeeKey = o.EmployeeKey WHERE COALESCE(o.ParentEmployeeKey, 0) <> 4 GROUP BY o.Title
