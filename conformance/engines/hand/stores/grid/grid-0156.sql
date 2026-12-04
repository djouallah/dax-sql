SELECT (SELECT SUM(return_amount) FROM store_returns WHERE COALESCE(return_amount,0) >= 10) AS v
