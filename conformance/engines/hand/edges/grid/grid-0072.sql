SELECT "Line Number", SUM(Quantity * "Unit Cost") AS v FROM Sales WHERE "Unit Price" IS NOT NULL GROUP BY "Line Number"
