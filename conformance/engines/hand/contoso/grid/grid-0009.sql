SELECT ProductKey, avg(Price) FROM Product GROUP BY ProductKey HAVING count(*) > 0
