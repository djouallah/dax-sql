SELECT return_id, SUM(return_amount) AS v FROM store_returns WHERE COALESCE(return_amount,0) >= 10 AND return_id IN ('SR2','SR1') GROUP BY return_id
