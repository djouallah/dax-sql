SELECT ProductKey, count(*) FROM Product GROUP BY ProductKey HAVING count(*) > 0
