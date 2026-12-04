SELECT return_id, SUM(return_amount) AS v FROM store_returns WHERE item_id IN ('I1','I2') GROUP BY return_id
