SELECT amount, SUM(amount) AS v FROM orders GROUP BY amount ORDER BY amount NULLS FIRST
