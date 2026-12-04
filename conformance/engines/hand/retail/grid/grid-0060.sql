SELECT amount, SUM(amount) AS v FROM orders GROUP BY amount ORDER BY v DESC NULLS LAST, amount NULLS FIRST
