SELECT o."Fiscal Year", NULLIF(COUNT(*), 0) AS v FROM Inventory AS f JOIN "Date" AS o ON f."Date" = o."Date" WHERE f."Date" IS NOT NULL GROUP BY o."Fiscal Year"
