SELECT return_id, COUNT(*) AS v FROM returns WHERE COALESCE(amount, 0) < 25 AND customer_id IN ('C1', 'C1') GROUP BY return_id
