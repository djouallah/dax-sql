SELECT o."Month Name", NULLIF(COUNT(*), 0) AS v FROM Inventory AS f JOIN "Date" AS o ON f."Date" = o."Date" WHERE f."On Hand" <> 33 GROUP BY o."Month Name"
