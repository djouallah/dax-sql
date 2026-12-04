SELECT customer_id, COUNT(*) AS v FROM returns WHERE customer_id IN ('C4', 'C4') OR COALESCE(amount, 0) >= 25 GROUP BY customer_id
