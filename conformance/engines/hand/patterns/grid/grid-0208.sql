SELECT o."Month Name", SUM(f.Quantity * f."Unit Cost") AS v FROM Sales AS f JOIN "Date" AS o ON f."Delivery Date" = o."Date" GROUP BY o."Month Name"
