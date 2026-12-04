SELECT return_date_id, SUM(return_amount) AS v FROM store_returns GROUP BY ROLLUP (return_date_id) ORDER BY return_date_id IS NULL, return_date_id
