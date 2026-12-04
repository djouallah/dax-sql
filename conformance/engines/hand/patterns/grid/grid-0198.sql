SELECT o."Day Name", COUNT(*) AS v FROM Sales AS f LEFT JOIN "Date" AS o ON f."Order Date" = o."Date" GROUP BY o."Day Name"
