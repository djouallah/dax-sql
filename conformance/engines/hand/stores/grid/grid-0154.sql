SELECT return_id, SUM(return_amount) AS v FROM store_returns WHERE return_amount IN (5,10) AND COALESCE(return_amount,0) >= 5 GROUP BY return_id
