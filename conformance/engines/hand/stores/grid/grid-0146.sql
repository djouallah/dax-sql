SELECT return_id, SUM(return_amount) AS v FROM store_returns GROUP BY ROLLUP (return_id) ORDER BY return_id IS NULL, return_id
