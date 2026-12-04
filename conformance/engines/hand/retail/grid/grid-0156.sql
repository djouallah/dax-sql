SELECT amount, COUNT(*) AS v FROM returns GROUP BY amount ORDER BY v DESC, amount
