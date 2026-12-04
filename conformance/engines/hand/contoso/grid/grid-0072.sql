SELECT ProductKey, avg(Price)::DOUBLE / nullif(avg(Price), 0) FROM Product GROUP BY ProductKey
