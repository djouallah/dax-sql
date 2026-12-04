SELECT o."Day Name", f.CurrencyCode, NULLIF(COUNT(DISTINCT f."Order Number"), 0) AS v FROM Sales AS f LEFT JOIN "Date" AS o ON f."Order Date" = o."Date" GROUP BY o."Day Name", f.CurrencyCode
