SELECT customer_id, COUNT(*) AS v FROM returns GROUP BY ROLLUP (customer_id) ORDER BY GROUPING(customer_id), customer_id
