SELECT (SELECT SUM(return_amount) FROM store_returns WHERE return_id IS NOT NULL AND return_id <> '') AS v
