SELECT order_id, SUM(amount) AS v
FROM orders
WHERE COALESCE(order_id, '') <> 'O2' OR (customer_id IS NOT NULL AND customer_id <> '')
GROUP BY order_id
