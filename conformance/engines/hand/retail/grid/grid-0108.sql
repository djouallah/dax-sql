SELECT SUM(amount) AS v
FROM orders
WHERE COALESCE(order_id, '') <> 'O3'
