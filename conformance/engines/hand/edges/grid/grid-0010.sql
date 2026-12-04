SELECT CustomerKey, SUM(Quantity * "Unit Cost") AS v FROM Sales
WHERE COALESCE("Line Number", 0) BETWEEN 1 AND 1
GROUP BY CustomerKey
