SELECT amount, COUNT(*) AS v FROM returns WHERE COALESCE(amount, 0) <> 10 OR COALESCE(amount, 0) = 25 GROUP BY amount
