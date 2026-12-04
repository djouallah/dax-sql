SELECT ProductKey, CAST(avg(Price) AS DOUBLE) / NULLIF(count(*), 0) FROM Product GROUP BY ProductKey
