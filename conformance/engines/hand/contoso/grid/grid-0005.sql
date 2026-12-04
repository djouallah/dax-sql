SELECT ProductKey, count(*) FROM Product WHERE CategoryKey IN (3, 1) GROUP BY ProductKey
