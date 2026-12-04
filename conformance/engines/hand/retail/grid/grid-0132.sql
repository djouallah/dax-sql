SELECT return_id, SUM(amount) AS v FROM returns WHERE return_id IS NOT NULL GROUP BY return_id
