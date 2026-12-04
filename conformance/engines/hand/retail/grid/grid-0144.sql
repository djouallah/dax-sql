SELECT return_id, COUNT(*) AS v FROM returns WHERE COALESCE(customer_id, '') <> 'C1' GROUP BY return_id
