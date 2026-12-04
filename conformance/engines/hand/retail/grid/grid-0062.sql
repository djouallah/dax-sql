SELECT customer_id, v FROM (SELECT customer_id, SUM(amount) AS v, GROUPING(customer_id) AS g FROM orders GROUP BY ROLLUP (customer_id)) s ORDER BY g, customer_id NULLS FIRST
