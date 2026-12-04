SELECT o."Month Name", SUM(f.Quantity) AS v FROM Sales AS f JOIN "Date" AS o ON f."Delivery Date" = o."Date" WHERE o."Fiscal Quarter" <> 4 GROUP BY o."Month Name"
