SELECT return_amount, SUM(return_amount) AS v FROM store_returns GROUP BY return_amount HAVING COALESCE(SUM(return_amount),0) > 0
