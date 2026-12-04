SELECT return_id, SUM(return_amount) AS v FROM store_returns WHERE return_amount IN (10,5) AND COALESCE(return_id,'') <> 'SR1' GROUP BY return_id
