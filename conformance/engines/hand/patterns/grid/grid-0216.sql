SELECT o."Working Day", f.EmployeeKey, NULLIF(COUNT(*), 0) AS v FROM Sales AS f LEFT JOIN "Date" AS o ON f."Delivery Date" = o."Date" GROUP BY o."Working Day", f.EmployeeKey
