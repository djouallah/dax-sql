SELECT CustomerKey, sum(Amount) AS v FROM Sales WHERE Amount IS NOT NULL GROUP BY CustomerKey
