-- DISTINCTCOUNT counts the blank as a value
SELECT NULLIF(COUNT(DISTINCT CustomerKey) + MAX(CASE WHEN CustomerKey IS NULL THEN 1 ELSE 0 END), 0) AS v FROM Sales
