SELECT StoreKey, SUM(Quantity * "Unit Price") * 2 AS a, COALESCE(SUM(Quantity * "Unit Price"), 0) + 1 AS b, COALESCE(SUM(Quantity * "Unit Price"), 0) AS c FROM Sales GROUP BY StoreKey
