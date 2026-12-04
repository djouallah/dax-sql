SELECT ProductKey, count(*) AS v FROM Product GROUP BY ProductKey ORDER BY v DESC, ProductKey
