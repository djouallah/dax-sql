SELECT SUM(amount) AS v
FROM orders
WHERE COALESCE(amount, 0) >= 50
