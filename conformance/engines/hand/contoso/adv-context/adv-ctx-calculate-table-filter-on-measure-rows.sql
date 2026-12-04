WITH cs AS (SELECT CustomerKey, sum(Amount) AS v FROM Sales GROUP BY CustomerKey)
SELECT (SELECT count(*) FROM Sales WHERE Amount > 100),
       (SELECT count(*) FROM Sales WHERE Amount > 100),
       (SELECT count(*) FROM Sales WHERE CustomerKey IN (SELECT CustomerKey FROM cs WHERE v > 1000)),
       (SELECT count(*) FROM Sales WHERE Amount > 100)
