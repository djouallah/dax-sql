SELECT ProductKey, count(*) FROM Product WHERE ProductKey >= 4 AND Price >= 20 GROUP BY ProductKey
