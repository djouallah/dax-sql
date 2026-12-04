WITH r AS (SELECT ProductKey, Weight, dense_rank() OVER (ORDER BY Weight ASC NULLS FIRST) AS r FROM Product)
SELECT * FROM r ORDER BY r, ProductKey
