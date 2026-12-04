SELECT amount, SUM(amount) AS v FROM returns WHERE customer_id = 'C4' AND return_id IS NOT NULL GROUP BY amount
