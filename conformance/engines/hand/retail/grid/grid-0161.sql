SELECT amount, COUNT(*) AS v FROM returns WHERE amount IN (10, 10) GROUP BY amount
