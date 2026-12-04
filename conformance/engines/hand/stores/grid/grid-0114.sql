SELECT return_id, item_id, sum(return_amount) FROM store_returns WHERE true GROUP BY return_id, item_id
