SELECT o."Month Name", NULLIF(COUNT(*), 0) AS v FROM Inventory AS f JOIN "Date" AS o ON f."Date" = o."Date"  GROUP BY o."Month Name"
