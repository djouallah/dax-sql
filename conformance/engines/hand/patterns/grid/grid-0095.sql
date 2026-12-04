SELECT "Line Number", SUM(Quantity) AS v FROM Sales WHERE "Unit Cost" >= 15.76 OR CustomerKey IS NOT NULL GROUP BY "Line Number"
