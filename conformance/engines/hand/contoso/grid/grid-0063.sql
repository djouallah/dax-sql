SELECT ProductKey, avg(Price) FROM Product WHERE Color IS NOT NULL AND Color <> '' OR Color = 'Black' GROUP BY ProductKey
