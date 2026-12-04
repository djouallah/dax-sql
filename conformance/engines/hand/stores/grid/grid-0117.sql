SELECT return_id, sum(return_amount) FROM store_returns WHERE NOT (coalesce(return_id, '') = 'SR1') OR coalesce(return_id, '') = 'SR2' GROUP BY return_id
