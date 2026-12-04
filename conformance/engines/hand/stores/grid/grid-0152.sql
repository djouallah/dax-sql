SELECT return_id, SUM(return_amount) AS v FROM store_returns WHERE return_date_id IS NOT NULL AND return_date_id <> '' GROUP BY return_id
