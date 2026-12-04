SELECT return_id, SUM(return_amount) AS v FROM store_returns WHERE return_id IN ('SR2','SR1') GROUP BY return_id
