SELECT return_amount, SUM(return_amount) AS v FROM store_returns GROUP BY ROLLUP (return_amount) ORDER BY return_amount IS NULL, return_amount
