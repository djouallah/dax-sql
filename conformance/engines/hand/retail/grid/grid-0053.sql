SELECT amount, SUM(amount) AS v FROM orders WHERE COALESCE(amount,0) <> 200 GROUP BY amount
