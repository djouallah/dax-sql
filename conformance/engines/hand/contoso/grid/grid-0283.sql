SELECT CustomerKey, sum(Amount) AS v FROM Sales GROUP BY CustomerKey HAVING count(*) > 0
