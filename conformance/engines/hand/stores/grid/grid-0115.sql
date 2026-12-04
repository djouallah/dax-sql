SELECT return_id, sum(return_amount) FROM store_returns WHERE coalesce(return_id, '') <> 'SR2' GROUP BY return_id
