SELECT ProductKey, avg(Price) FROM Product WHERE ProductKey < 3 GROUP BY ProductKey
