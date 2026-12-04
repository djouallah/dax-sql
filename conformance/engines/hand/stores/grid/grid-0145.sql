SELECT return_amount, SUM(return_amount) AS v FROM store_returns WHERE (COALESCE(return_amount,0) >= 5 AND COALESCE(return_amount,0) <= 5) OR COALESCE(item_id,'') <> 'I2' GROUP BY return_amount
