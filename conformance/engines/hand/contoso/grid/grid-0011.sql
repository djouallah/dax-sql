SELECT ProductKey, count(*) FROM Product GROUP BY ProductKey ORDER BY ProductKey NULLS FIRST
