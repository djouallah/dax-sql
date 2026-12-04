SELECT CustomerKey, NULLIF(COUNT(DISTINCT CustomerKey), 0) AS v FROM Sales
WHERE COALESCE("Line Number", 0) BETWEEN 1 AND 2 AND COALESCE("Loyalty Points", 0) <> 25
GROUP BY CustomerKey
