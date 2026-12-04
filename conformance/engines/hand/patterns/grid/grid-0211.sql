SELECT o."Month Name", f.EmployeeKey, NULLIF(COUNT(DISTINCT f.ProductKey), 0) AS v FROM Sales AS f JOIN "Date" AS o ON f."Delivery Date" = o."Date" GROUP BY o."Month Name", f.EmployeeKey
