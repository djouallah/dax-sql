SELECT return_id, SUM(amount) AS v FROM returns WHERE COALESCE(amount, 0) < 10 GROUP BY return_id
