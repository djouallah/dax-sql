SELECT "Line Number", COUNT(DISTINCT ProductKey) AS v FROM Sales WHERE "Delivery Date" = DATE '2024-06-27' AND "Order Number" < 132 GROUP BY "Line Number"
