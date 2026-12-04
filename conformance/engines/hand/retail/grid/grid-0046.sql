SELECT customer_id, COUNT(*) AS v FROM customers WHERE region IN ('WEST','EAST') GROUP BY customer_id
