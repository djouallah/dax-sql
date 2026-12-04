SELECT amount, SUM(amount) AS a, SUM(amount) AS b FROM returns GROUP BY amount
