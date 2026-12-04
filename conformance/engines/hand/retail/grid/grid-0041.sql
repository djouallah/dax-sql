SELECT customer_id, COUNT(*) AS v FROM customers WHERE region IN ('WEST','EAST') AND region IN ('WEST','NORTH') GROUP BY customer_id
