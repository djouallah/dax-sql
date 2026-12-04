SELECT return_id, SUM(return_amount) AS v FROM store_returns WHERE COALESCE(item_id,'') = 'I2' GROUP BY return_id
