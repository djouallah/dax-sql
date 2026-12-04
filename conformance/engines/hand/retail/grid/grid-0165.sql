SELECT return_id, COUNT(*) AS v FROM returns WHERE customer_id = 'C1' GROUP BY return_id
