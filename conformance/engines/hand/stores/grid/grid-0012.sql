SELECT customer_id, COUNT(*) AS v FROM customers GROUP BY ROLLUP (customer_id) ORDER BY GROUPING(customer_id), customer_id NULLS FIRST
