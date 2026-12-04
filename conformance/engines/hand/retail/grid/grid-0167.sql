SELECT return_id, COUNT(*) AS v FROM returns WHERE customer_id IS NOT NULL OR return_id IS DISTINCT FROM 'R1' GROUP BY return_id
