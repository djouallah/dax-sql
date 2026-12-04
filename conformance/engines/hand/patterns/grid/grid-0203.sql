SELECT o.Weekday, NULLIF(COUNT(DISTINCT f."Order Number"), 0) AS v FROM Sales AS f JOIN "Date" AS o ON f."Delivery Date" = o."Date" GROUP BY o.Weekday
