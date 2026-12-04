SELECT * FROM (SELECT amount, SUM(amount) AS v FROM orders GROUP BY amount) s WHERE v IS NOT NULL
