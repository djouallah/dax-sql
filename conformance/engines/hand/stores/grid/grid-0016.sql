SELECT customer_id, COUNT(*) AS v FROM customers WHERE region IS NULL OR region = '' GROUP BY customer_id
