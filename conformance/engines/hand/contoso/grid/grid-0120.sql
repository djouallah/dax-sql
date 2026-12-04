SELECT ProductKey, avg(Price) FROM Product GROUP BY ProductKey HAVING count(*) IS NOT NULL AND avg(Price) IS NOT NULL
