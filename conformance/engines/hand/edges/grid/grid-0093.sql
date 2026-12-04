-- CustomerKey = 16 (blank is 0) or Ship Date <> 2024-05-07 (a blank date is not that date); v = COUNTROWS
SELECT s.Quantity, COUNT(*) AS v
FROM Sales AS s
WHERE COALESCE(s.CustomerKey, 0) = 16 OR s."Ship Date" IS NULL OR s."Ship Date" <> DATE '2024-05-07'
GROUP BY s.Quantity
