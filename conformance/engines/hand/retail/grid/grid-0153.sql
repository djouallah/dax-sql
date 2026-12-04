SELECT amount, SUM(amount) AS v FROM returns GROUP BY amount HAVING COUNT(*) > 0
