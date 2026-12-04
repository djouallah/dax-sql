SELECT StoreKey, SUM(Quantity) AS v FROM Sales WHERE COALESCE("Order Date" IN (DATE '2023-05-25', DATE '2023-10-14'), false) OR ProductKey IS NULL GROUP BY StoreKey
