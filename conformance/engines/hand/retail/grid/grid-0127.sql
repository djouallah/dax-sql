SELECT customer_id, COUNT(*) AS v FROM returns WHERE amount IS NOT NULL GROUP BY customer_id
