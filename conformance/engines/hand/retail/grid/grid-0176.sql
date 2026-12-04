SELECT return_id, COUNT(*) AS v FROM returns WHERE amount IS NOT NULL GROUP BY return_id
