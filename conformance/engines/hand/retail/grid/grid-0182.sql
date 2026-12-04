SELECT return_id, COUNT(*) AS v FROM returns WHERE (COALESCE(amount, 0) >= 10 AND COALESCE(amount, 0) <= 10) OR NOT (COALESCE(amount, 0) = 10) GROUP BY return_id
