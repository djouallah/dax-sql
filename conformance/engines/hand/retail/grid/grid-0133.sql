SELECT return_id, COUNT(*) AS v FROM returns WHERE customer_id IN ('C1', 'C4') AND customer_id IN ('C4') GROUP BY return_id
