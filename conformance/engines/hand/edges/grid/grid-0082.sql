SELECT "Line Number", COUNT(*) AS v FROM Sales GROUP BY "Line Number" HAVING SUM(Quantity * "Unit Cost") IS NOT NULL
