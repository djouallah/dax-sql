SELECT customer_id, SUM(amount) AS v
FROM orders
WHERE order_id IS NOT NULL AND order_id <> '' AND amount >= 300
GROUP BY customer_id
