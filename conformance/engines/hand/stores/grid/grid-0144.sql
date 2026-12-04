SELECT return_amount, SUM(return_amount) AS v FROM store_returns WHERE COALESCE(return_id,'') <> 'SR2' AND return_id IS NOT NULL AND return_id <> '' GROUP BY return_amount
