SELECT return_id, sum(return_amount) FROM store_returns WHERE coalesce(item_id, '') <> 'I2' AND NOT (coalesce(return_amount, 0) = 5) GROUP BY return_id
