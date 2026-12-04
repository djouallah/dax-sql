SELECT o.Weekday, f.Quantity, SUM(f.Quantity * f."Unit Cost") AS v FROM Sales AS f JOIN "Date" AS o ON f."Order Date" = o."Date" GROUP BY o.Weekday, f.Quantity
