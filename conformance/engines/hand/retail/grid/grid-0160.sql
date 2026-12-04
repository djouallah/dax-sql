SELECT amount, CAST(COUNT(*) AS DOUBLE) / COUNT(*) AS r FROM returns GROUP BY amount
