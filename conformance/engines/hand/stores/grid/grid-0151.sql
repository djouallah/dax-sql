SELECT (SELECT SUM(return_amount) FROM store_returns WHERE COALESCE(return_id,'') <> 'SR2') AS v
