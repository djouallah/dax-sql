SELECT return_id, SUM(return_amount) FROM store_returns WHERE return_amount = 5 OR item_id IS NOT NULL GROUP BY return_id
