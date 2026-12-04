SELECT return_id, COUNT(*) AS v FROM returns WHERE return_id IS DISTINCT FROM 'R1' AND return_id IS NOT NULL GROUP BY return_id
