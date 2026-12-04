SELECT ProductKey, CAST(count(*) AS DOUBLE) / count(*) FROM Product GROUP BY ProductKey
