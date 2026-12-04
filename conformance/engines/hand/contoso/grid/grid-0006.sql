SELECT ProductKey, count(*) FROM Product WHERE ProductKey IN (4, 1) GROUP BY ProductKey
