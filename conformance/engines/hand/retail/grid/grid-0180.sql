SELECT return_id, SUM(amount) AS v FROM returns WHERE return_id IS DISTINCT FROM 'R1' GROUP BY return_id
