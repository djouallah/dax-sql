SELECT StoreKey, SUM(Quantity * "Unit Price") AS v FROM Sales GROUP BY StoreKey ORDER BY v DESC NULLS LAST, StoreKey NULLS FIRST
