SELECT return_amount, SUM(return_amount) AS v FROM store_returns GROUP BY return_amount HAVING SUM(return_amount) IS NOT NULL
