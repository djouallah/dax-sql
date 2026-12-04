SELECT return_amount, return_date_id, SUM(return_amount) AS v FROM store_returns GROUP BY return_amount, return_date_id
