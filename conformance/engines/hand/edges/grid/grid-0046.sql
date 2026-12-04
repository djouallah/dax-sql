SELECT SUM(Quantity * "Unit Price") AS v FROM Sales WHERE COALESCE(StoreKey, '') <> 'TYO-01'
