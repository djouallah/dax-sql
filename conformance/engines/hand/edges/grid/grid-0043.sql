-- BLANK compares as 0
SELECT StoreKey, NULLIF(COUNT(DISTINCT CustomerKey), 0) AS v FROM Sales WHERE COALESCE("Unit Price", 0) >= 0 AND COALESCE("Unit Price", 0) <= 9.99 GROUP BY StoreKey
