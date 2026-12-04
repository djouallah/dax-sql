SELECT return_id, SUM(return_amount) AS v FROM store_returns WHERE COALESCE(return_amount,0) <> 5 OR (COALESCE(return_amount,0) >= 5 AND COALESCE(return_amount,0) <= 10) GROUP BY return_id
