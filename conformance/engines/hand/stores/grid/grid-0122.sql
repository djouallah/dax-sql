SELECT return_id, SUM(return_amount) AS v FROM store_returns GROUP BY return_id ORDER BY v DESC, return_id
