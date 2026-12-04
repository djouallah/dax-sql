-- DISTINCTCOUNT counts the blank: never blank on a group with rows
SELECT CustomerKey, NULLIF(COUNT(DISTINCT CustomerKey), 0) AS v FROM Sales GROUP BY CustomerKey
