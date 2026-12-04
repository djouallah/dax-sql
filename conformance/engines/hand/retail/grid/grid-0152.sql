SELECT (SELECT SUM(amount) FROM returns WHERE customer_id IS NOT NULL) AS v
