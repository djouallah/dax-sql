SELECT return_id, SUM(return_amount) AS v FROM store_returns WHERE return_amount IS NOT NULL GROUP BY return_id
