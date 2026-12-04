SELECT ProductKey, avg(Price) AS v FROM Product GROUP BY ProductKey HAVING avg(Price) IS NOT NULL
