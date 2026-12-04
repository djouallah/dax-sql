SELECT StoreKey, SUM(Quantity * "Unit Price") AS v FROM Sales GROUP BY StoreKey
