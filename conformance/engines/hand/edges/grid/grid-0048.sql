SELECT StoreKey, COUNT(*) AS v FROM Sales GROUP BY StoreKey HAVING SUM(Quantity * "Unit Cost") IS NOT NULL
