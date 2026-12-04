SELECT o."Fiscal Quarter", NULLIF(COUNT(*), 0) AS v FROM Inventory AS f JOIN "Date" AS o ON f."Date" = o."Date" WHERE f.ProductKey <> 10 GROUP BY o."Fiscal Quarter"
