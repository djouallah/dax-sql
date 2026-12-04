SELECT ProductKey, avg(Price) FROM Product WHERE CategoryKey <> 3 GROUP BY ProductKey
