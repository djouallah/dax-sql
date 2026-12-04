SELECT ProductKey, avg(Price) AS v FROM Product GROUP BY ProductKey ORDER BY v DESC NULLS LAST, ProductKey NULLS FIRST
