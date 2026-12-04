SELECT amount, SUM(amount) AS v FROM orders WHERE COALESCE(amount,0) < 100 AND COALESCE(amount,0) >= 50 AND COALESCE(amount,0) <= 300 GROUP BY amount
