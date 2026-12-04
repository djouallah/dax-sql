SELECT return_id, COUNT(*) AS v FROM returns GROUP BY return_id HAVING COALESCE(SUM(amount), 0) > 0
