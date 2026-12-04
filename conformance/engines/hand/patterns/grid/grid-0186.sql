SELECT o.City, f.CurrencyCode, NULLIF(COUNT(DISTINCT f.CustomerKey), 0) AS v FROM Sales AS f JOIN Customer AS o ON f.CustomerKey = o.CustomerKey GROUP BY o.City, f.CurrencyCode
