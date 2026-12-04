SELECT return_id, SUM(amount) AS v FROM returns GROUP BY return_id ORDER BY return_id NULLS FIRST
