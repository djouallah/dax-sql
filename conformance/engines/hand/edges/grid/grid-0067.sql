SELECT "Line Number", SUM(Quantity) AS v FROM Sales GROUP BY "Line Number" ORDER BY v DESC NULLS LAST, "Line Number" NULLS FIRST
