SELECT ProductKey, avg(Price) FROM Product GROUP BY ROLLUP (ProductKey) ORDER BY ProductKey IS NULL, ProductKey
