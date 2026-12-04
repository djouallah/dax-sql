SELECT customer_id, COUNT(*) AS v FROM customers WHERE NOT (customer_id IS NOT DISTINCT FROM 'C1') OR customer_id IS DISTINCT FROM 'C2' GROUP BY customer_id
