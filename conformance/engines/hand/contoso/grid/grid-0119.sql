SELECT ProductKey, count(*) FROM Product GROUP BY ProductKey HAVING coalesce(avg(Price), 0) > 0
