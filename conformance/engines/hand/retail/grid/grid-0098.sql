SELECT order_id, SUM(amount) AS v
FROM orders
GROUP BY ROLLUP (order_id)
ORDER BY GROUPING(order_id), order_id
