-- Year and city are not related to each other: the cross join of their values, each with its table's blank row.
SELECT y.Year, c.City FROM (SELECT Year FROM "Date" UNION SELECT NULL) y, (SELECT City FROM Customer UNION SELECT NULL) c
ORDER BY y.Year NULLS FIRST, c.City NULLS FIRST
