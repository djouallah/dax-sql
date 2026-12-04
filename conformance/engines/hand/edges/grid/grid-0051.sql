SELECT StoreKey, SUM(Quantity * "Unit Cost") AS v FROM Sales GROUP BY StoreKey
