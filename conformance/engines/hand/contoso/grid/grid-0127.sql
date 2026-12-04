SELECT ProductKey, count(*) FROM Product WHERE Price < 60 GROUP BY ProductKey
