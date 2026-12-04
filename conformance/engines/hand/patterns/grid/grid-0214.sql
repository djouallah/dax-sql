SELECT o."Working Day", SUM(f.Quantity) AS v FROM Sales AS f LEFT JOIN "Date" AS o ON f."Delivery Date" = o."Date" WHERE COALESCE(o."Working Day", FALSE) = FALSE GROUP BY o."Working Day"
