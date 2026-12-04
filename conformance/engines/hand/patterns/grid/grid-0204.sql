SELECT o.Weekday, SUM(f.Quantity) AS v FROM Sales AS f JOIN "Date" AS o ON f."Delivery Date" = o."Date" WHERE o.Weekday >= 6 GROUP BY o.Weekday
